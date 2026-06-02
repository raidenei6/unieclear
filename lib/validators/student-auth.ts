import { z } from "zod";

export const SendOtpSchema = z.object({
  email: z.string().email("Invalid email address"),
  studentId: z.string().min(1, "Student ID is required"),
});

export const VerifyOtpSchema = z.object({
  email: z.string().email("Invalid email address"),
  studentId: z.string().min(1, "Student ID is required"),
  code: z.string().min(6, "Verification code must be 6 digits").max(6, "Verification code must be 6 digits"),
});

export const StudentLoginSchema = z.object({
  email: z.string().email("Invalid email address"),
  studentId: z.string().min(1, "Student ID is required"),
});
