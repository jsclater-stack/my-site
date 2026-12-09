import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    service: "capstone", // which decision service is answering
    specVersion: "2", // which version of the problem format it speaks
    domain: "inventory", // the bakery's daily batch
    studentToken: process.env.SITE_TOKEN, // proves this service is yours
  });
}
