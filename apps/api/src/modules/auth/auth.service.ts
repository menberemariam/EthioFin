import { randomUUID, createHash } from "node:crypto";
import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { MembershipRole, Prisma } from "@prisma/client";
import * as argon2 from "argon2";
import { PrismaService } from "../../database/prisma.service";
import { AuthenticatedUser } from "../../common/types/authenticated-user";
import { ChangePasswordDto } from "./dto/change-password.dto";
import { LoginDto } from "./dto/login.dto";
import { RegisterDto } from "./dto/register.dto";

const ACCESS_TOKEN_SECONDS = 15 * 60;
const REFRESH_TOKEN_SECONDS = 30 * 24 * 60 * 60;

export interface TokenUser {
  id: string;
  email: string;
  displayName: string;
  createdAt: Date;
}

interface RefreshPayload {
  sub: string;
  typ: "refresh";
  jti: string;
}

export interface AuthResponse {
  user: TokenUser;
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthResponse> {
    const email = dto.email.trim().toLowerCase();
    const displayName = dto.displayName.trim();
    const passwordHash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
    });

    try {
      const user = await this.prisma.$transaction(async (tx) => {
        const existing = await tx.user.findUnique({ where: { email } });
        if (existing) {
          throw new ConflictException(
            "An account with this email already exists",
          );
        }

        const created = await tx.user.create({
          data: { email, displayName, passwordHash },
          select: { id: true, email: true, displayName: true, createdAt: true },
        });
        const workspace = await tx.workspace.create({
          data: {
            name: `${displayName}'s Personal`,
            type: "PERSONAL",
            createdById: created.id,
            personalOwnerId: created.id,
          },
        });
        await tx.workspaceMember.create({
          data: {
            workspaceId: workspace.id,
            userId: created.id,
            role: MembershipRole.OWNER,
          },
        });
        return created;
      });

      return this.issueTokens(user);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new ConflictException(
          "An account with this email already exists",
        );
      }
      throw error;
    }
  }

  async login(dto: LoginDto): Promise<AuthResponse> {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.trim().toLowerCase() },
    });
    if (!user || !(await argon2.verify(user.passwordHash, dto.password))) {
      throw new UnauthorizedException("Invalid email or password");
    }

    return this.issueTokens({
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      createdAt: user.createdAt,
    });
  }

  async refresh(refreshToken: string): Promise<AuthResponse> {
    let payload: RefreshPayload;
    try {
      payload = await this.jwt.verifyAsync<RefreshPayload>(refreshToken, {
        secret: this.config.getOrThrow<string>("JWT_REFRESH_SECRET"),
      });
    } catch {
      throw new UnauthorizedException("Invalid or expired refresh token");
    }
    if (payload.typ !== "refresh" || !payload.sub || !payload.jti) {
      throw new UnauthorizedException("Invalid refresh token");
    }

    const now = new Date();
    const oldHash = this.hashToken(refreshToken);
    const oldToken = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: oldHash },
      include: { user: true },
    });
    if (
      !oldToken ||
      oldToken.userId !== payload.sub ||
      oldToken.revokedAt ||
      oldToken.expiresAt <= now
    ) {
      throw new UnauthorizedException("Invalid or expired refresh token");
    }

    const nextRefreshToken = await this.signRefreshToken(oldToken.userId);
    const nextHash = this.hashToken(nextRefreshToken);
    try {
      await this.prisma.$transaction(async (tx) => {
        const revoked = await tx.refreshToken.updateMany({
          where: { id: oldToken.id, revokedAt: null, expiresAt: { gt: now } },
          data: { revokedAt: now },
        });
        if (revoked.count !== 1) {
          throw new UnauthorizedException(
            "Refresh token has already been used",
          );
        }
        await tx.refreshToken.create({
          data: {
            userId: oldToken.userId,
            tokenHash: nextHash,
            expiresAt: new Date(Date.now() + REFRESH_TOKEN_SECONDS * 1000),
          },
        });
      });
    } catch (error) {
      if (error instanceof UnauthorizedException) throw error;
      throw error;
    }

    const accessToken = await this.signAccessToken({
      id: oldToken.user.id,
      email: oldToken.user.email,
    });
    return {
      user: {
        id: oldToken.user.id,
        email: oldToken.user.email,
        displayName: oldToken.user.displayName,
        createdAt: oldToken.user.createdAt,
      },
      accessToken,
      refreshToken: nextRefreshToken,
    };
  }

  async logout(refreshToken: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: this.hashToken(refreshToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async getProfile(authenticatedUser: AuthenticatedUser): Promise<TokenUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: authenticatedUser.id },
      select: { id: true, email: true, displayName: true, createdAt: true },
    });
    if (!user) throw new UnauthorizedException("User no longer exists");
    return user;
  }

  async changePassword(
    authenticatedUser: AuthenticatedUser,
    dto: ChangePasswordDto,
  ): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: authenticatedUser.id },
    });
    if (
      !user ||
      !(await argon2.verify(user.passwordHash, dto.currentPassword))
    ) {
      throw new UnauthorizedException("Current password is incorrect");
    }

    const passwordHash = await argon2.hash(dto.newPassword, {
      type: argon2.argon2id,
    });
    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: user.id },
        data: { passwordHash },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: now },
      }),
    ]);
  }

  private async issueTokens(user: TokenUser): Promise<AuthResponse> {
    const [accessToken, refreshToken] = await Promise.all([
      this.signAccessToken({ id: user.id, email: user.email }),
      this.signRefreshToken(user.id),
    ]);
    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: this.hashToken(refreshToken),
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_SECONDS * 1000),
      },
    });
    return { user, accessToken, refreshToken };
  }

  private signAccessToken(
    user: Pick<TokenUser, "id" | "email">,
  ): Promise<string> {
    return this.jwt.signAsync(
      { sub: user.id, email: user.email, typ: "access" },
      {
        secret: this.config.getOrThrow<string>("JWT_ACCESS_SECRET"),
        expiresIn: ACCESS_TOKEN_SECONDS,
      },
    );
  }

  private signRefreshToken(userId: string): Promise<string> {
    return this.jwt.signAsync(
      { sub: userId, typ: "refresh", jti: randomUUID() },
      {
        secret: this.config.getOrThrow<string>("JWT_REFRESH_SECRET"),
        expiresIn: REFRESH_TOKEN_SECONDS,
      },
    );
  }

  private hashToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }
}
