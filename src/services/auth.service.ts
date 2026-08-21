import { PrismaClient } from "@prisma/client";
import { hashPassword, comparePassword } from "../utils/password.js";
import { generateToken } from "../utils/jwt.js";

const prisma = new PrismaClient();

interface RegisterInput {
  name: string;
  phone: string;
  password: string;
}

interface LoginInput {
  phone: string;
  password: string;
}

export const registerUser = async ({
  name,
  phone,
  password,
}: RegisterInput) => {
  const existingUser = await prisma.user.findUnique({
    where: { phone },
  });

  if (existingUser) {
    throw new Error("User with this phone number already exists");
  }

  const passwordHash = await hashPassword(password);

  const user = await prisma.user.create({
    data: {
      name,
      phone,
      passwordHash,
      wallet: {
        create: {
          balance: 0,
          currency: "NPR",
        },
      },
    },
    include: {
      wallet: true,
    },
  });

  const token = generateToken(user.id);

  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      phone: user.phone,
      role: user.role,
      wallet: user.wallet,
    },
  };
};

export const loginUser = async ({ phone, password }: LoginInput) => {
  const user = await prisma.user.findUnique({
    where: { phone },
    include: {
      wallet: true,
    },
  });

  if (!user) {
    throw new Error("Invalid phone number or password");
  }

  const passwordValid = await comparePassword(password, user.passwordHash);

  if (!passwordValid) {
    throw new Error("Invalid phone number or password");
  }

  const token = generateToken(user.id);

  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      phone: user.phone,
      role: user.role,
      wallet: user.wallet,
    },
  };
};