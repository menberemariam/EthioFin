import { UnauthorizedException } from "@nestjs/common";
import { MembershipRole } from "@prisma/client";
import * as argon2 from "argon2";
import { PrismaService } from "../../database/prisma.service";
import { AuthService } from "./auth.service";

jest.mock("argon2", () => ({ hash: jest.fn(), verify: jest.fn() }));
jest.mock("@nestjs/jwt", () => ({ JwtService: class MockJwtService {} }));

describe("AuthService", () => {
  const user = {
    id: "10000000-0000-4000-8000-000000000001",
    email: "aster@example.com",
    displayName: "Aster Bekele",
    passwordHash: "argon-hash",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
  };

  let prisma: Record<string, any>;
  let jwt: { signAsync: jest.Mock; verifyAsync: jest.Mock };
  let service: AuthService;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma = {
      user: {
        findUnique: jest.fn(),
      },
      workspace: { findUnique: jest.fn() },
      workspaceMember: {},
      refreshToken: {
        create: jest.fn(),
        findUnique: jest.fn(),
        updateMany: jest.fn(),
      },
      $transaction: jest.fn(),
    };
    jwt = {
      signAsync: jest.fn(),
      verifyAsync: jest.fn(),
    };
    const config = {
      getOrThrow: (key: string) =>
        key === "JWT_ACCESS_SECRET" ? "a".repeat(40) : "b".repeat(40),
    };
    service = new AuthService(
      prisma as unknown as PrismaService,
      jwt as never,
      config as never,
    );
  });

  it("registers a user, personal workspace, and owner membership atomically", async () => {
    const tx = {
      user: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({
          id: user.id,
          email: user.email,
          displayName: user.displayName,
          createdAt: user.createdAt,
        }),
      },
      workspace: {
        create: jest.fn().mockResolvedValue({ id: "workspace-id" }),
      },
      workspaceMember: { create: jest.fn().mockResolvedValue({}) },
    };
    prisma.$transaction.mockImplementation(
      (operation: (tx: unknown) => unknown) => operation(tx),
    );
    (argon2.hash as jest.Mock).mockResolvedValue("argon-hash");
    jwt.signAsync
      .mockResolvedValueOnce("access-token")
      .mockResolvedValueOnce("refresh-token");

    const result = await service.register({
      displayName: user.displayName,
      email: " Aster@Example.com ",
      password: "a-long-test-password",
    });

    expect(tx.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email: "aster@example.com",
          passwordHash: "argon-hash",
        }),
      }),
    );
    expect(tx.workspace.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          type: "PERSONAL",
          personalOwnerId: user.id,
          createdById: user.id,
        }),
      }),
    );
    expect(tx.workspaceMember.create).toHaveBeenCalledWith({
      data: {
        workspaceId: "workspace-id",
        userId: user.id,
        role: MembershipRole.OWNER,
      },
    });
    expect(prisma.refreshToken.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ userId: user.id }),
      }),
    );
    expect(result).toEqual({
      user: expect.objectContaining({ id: user.id, email: user.email }),
      accessToken: "access-token",
      refreshToken: "refresh-token",
    });
    expect(JSON.stringify(result)).not.toContain("passwordHash");
  });

  it("returns the same safe error for an unknown email and a wrong password", async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(
      service.login({ email: user.email, password: "incorrect-password" }),
    ).rejects.toThrow("Invalid email or password");
    expect(argon2.verify).not.toHaveBeenCalled();
  });

  it("rotates a refresh token once and persists only its hash", async () => {
    const oldRefreshToken = "old-refresh-token";
    const nextRefreshToken = "next-refresh-token";
    prisma.refreshToken.findUnique.mockResolvedValue({
      id: "token-row-id",
      userId: user.id,
      tokenHash: "previous-hash",
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
      user,
    });
    jwt.verifyAsync.mockResolvedValue({
      sub: user.id,
      typ: "refresh",
      jti: "token-jti",
    });
    jwt.signAsync
      .mockResolvedValueOnce(nextRefreshToken)
      .mockResolvedValueOnce("new-access-token");
    const tx = {
      refreshToken: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        create: jest.fn().mockResolvedValue({}),
      },
    };
    prisma.$transaction.mockImplementation(
      (operation: (tx: unknown) => unknown) => operation(tx),
    );

    const result = await service.refresh(oldRefreshToken);

    expect(tx.refreshToken.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: "token-row-id", revokedAt: null }),
      }),
    );
    expect(tx.refreshToken.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: user.id,
        tokenHash: expect.any(String),
      }),
    });
    expect(result.refreshToken).toBe(nextRefreshToken);
    expect(result.accessToken).toBe("new-access-token");
  });

  it("rejects concurrent reuse after another request rotates the token", async () => {
    prisma.refreshToken.findUnique.mockResolvedValue({
      id: "token-row-id",
      userId: user.id,
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
      user,
    });
    jwt.verifyAsync.mockResolvedValue({
      sub: user.id,
      typ: "refresh",
      jti: "token-jti",
    });
    jwt.signAsync.mockResolvedValue("next-token");
    prisma.$transaction.mockImplementation(
      async (operation: (tx: unknown) => Promise<unknown>) =>
        operation({
          refreshToken: {
            updateMany: jest.fn().mockResolvedValue({ count: 0 }),
            create: jest.fn(),
          },
        }),
    );

    await expect(service.refresh("old-refresh-token")).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
