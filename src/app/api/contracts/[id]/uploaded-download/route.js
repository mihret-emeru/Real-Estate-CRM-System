import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";

import { authOptions } from "@/lib/auth";
import connectDB from "@/lib/mongodb";
import Contract from "@/models/Contract";

export async function GET(request, { params }) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, message: "Unauthorized." },
        { status: 401 },
      );
    }

    await connectDB();

    const { id } = await params;
    const contract = await Contract.findById(id);

    if (!contract) {
      return NextResponse.json(
        { success: false, message: "Contract not found." },
        { status: 404 },
      );
    }

    if (contract.contractType !== "uploaded" || !contract.document?.fileUrl) {
      return NextResponse.json(
        { success: false, message: "Uploaded contract not found." },
        { status: 404 },
      );
    }

    const isAdmin = session.user.role === "admin";
    const isManager = session.user.role === "manager";
    const isClient =
      session.user.role === "client" &&
      String(contract.client) === String(session.user.id);

    if (!isAdmin && !isManager && !isClient) {
      return NextResponse.json(
        { success: false, message: "You are not authorized." },
        { status: 403 },
      );
    }

    const fileUrl = new URL(contract.document.fileUrl);

    if (fileUrl.hostname !== "res.cloudinary.com") {
      return NextResponse.json(
        { success: false, message: "Invalid document storage URL." },
        { status: 400 },
      );
    }

    const fileResponse = await fetch(fileUrl);

    if (!fileResponse.ok) {
      throw new Error("Could not retrieve the uploaded contract.");
    }

    const fileBuffer = await fileResponse.arrayBuffer();

    const originalName = contract.document.fileName || "signed-contract.pdf";
    const safeName = originalName.replace(/[\\/:*?"<>|]/g, "_");
    const fallbackName = safeName.replace(/[^\x20-\x7E]/g, "_");

    return new Response(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type": contract.document.mimeType || "application/pdf",
        "Content-Disposition": `attachment; filename="${fallbackName}"; filename*=UTF-8''${encodeURIComponent(safeName)}`,
        "Content-Length": String(fileBuffer.byteLength),
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Uploaded contract download error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to download contract." },
      { status: 500 },
    );
  }
}
