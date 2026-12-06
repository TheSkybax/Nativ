import { NextResponse } from "next/server";
import { z } from "zod";
import { authenticateUser } from "@/lib/auth-store";

const schema = z.object({
  username: z.string().min(1),
  // Signing in only checks that a password was supplied; the length policy
  // belongs to registration.
  password: z.string().min(1)
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: "Enter a username and password."
      },
      { status: 400 }
    );
  }

  try {
    const parsed = schema.parse(body);
    const user = await authenticateUser(parsed);

    return NextResponse.json({
      success: true,
      user
    });
  } catch (error) {
    const message =
      error instanceof z.ZodError
        ? "Enter a username and password."
        : error instanceof Error
          ? error.message
          : "Unable to sign in.";

    return NextResponse.json(
      {
        success: false,
        error: message
      },
      { status: error instanceof z.ZodError ? 400 : 401 }
    );
  }
}
