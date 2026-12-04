import { NextResponse } from "next/server";
import { addGroup, deleteGroup, getGroups } from "@/lib/storage";

// GET: Lấy danh sách nhóm
export async function GET() {
  try {
    const groups = await getGroups();

    return NextResponse.json({
      success: true,
      data: groups,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Không thể lấy danh sách nhóm";

    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

// POST: Thêm nhóm mới
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      name?: string;
      url?: string;
    };

    const name = body.name?.trim();
    const url = body.url?.trim();

    if (!name || !url) {
      return NextResponse.json(
        { success: false, message: "Vui lòng nhập tên nhóm và đường dẫn" },
        { status: 400 },
      );
    }

    const group = await addGroup({ name, url });

    return NextResponse.json({
      success: true,
      message: "Đã thêm nhóm Facebook",
      data: group,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Không thể thêm nhóm";

    return NextResponse.json({ success: false, message }, { status: 400 });
  }
}

// DELETE: Xóa nhóm theo id
export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { success: false, message: "Thiếu id nhóm" },
        { status: 400 },
      );
    }

    await deleteGroup(id);

    return NextResponse.json({
      success: true,
      message: "Đã xóa nhóm Facebook",
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Không thể xóa nhóm";

    return NextResponse.json({ success: false, message }, { status: 400 });
  }
}
