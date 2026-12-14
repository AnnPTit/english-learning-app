"use server";

import { revalidatePath } from "next/cache";

// Mọi action làm mới cả nhánh `/todos` vì thời khoá biểu ở `/todos/week` cũng
// hiển thị chính các Todo này.
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";
import { isDateString, parseDateTimeLocalVi, todayDateString } from "@/lib/date";

export async function createTodo(formData: FormData) {
  const user = await getCurrentUser();
  const title = String(formData.get("title") ?? "").trim();
  if (!title) return;

  const dateValue = String(formData.get("date") ?? todayDateString());
  if (!isDateString(dateValue)) throw new Error("Ngày của việc cần làm không hợp lệ");

  const lastTodo = await prisma.todo.findFirst({
    where: { userId: user.id, date: dateValue },
    orderBy: { sortOrder: "desc" },
    select: { sortOrder: true },
  });

  // Việc mới luôn không có giờ nhắc. Muốn nhắc thì chạm vào việc trong danh
  // sách để đặt sau, tránh làm nặng form thêm việc.
  await prisma.todo.create({
    data: {
      userId: user.id,
      title,
      date: dateValue,
      sortOrder: (lastTodo?.sortOrder ?? 0) + 1,
    },
  });
  revalidatePath("/todos", "layout");
}

export async function toggleTodo(todoId: string) {
  const user = await getCurrentUser();
  const todo = await prisma.todo.findUniqueOrThrow({ where: { id: todoId } });
  if (todo.userId !== user.id) throw new Error("Không có quyền sửa việc này");

  await prisma.todo.update({
    where: { id: todoId },
    data: {
      completed: !todo.completed,
      skipped: false,
      ...(!todo.completed ? { remindedAt: null } : {}),
    },
  });
  revalidatePath("/todos", "layout");
}

export async function toggleTodoSkipped(todoId: string) {
  const user = await getCurrentUser();
  const todo = await prisma.todo.findUniqueOrThrow({ where: { id: todoId } });
  if (todo.userId !== user.id) throw new Error("Không có quyền sửa việc này");

  await prisma.todo.update({
    where: { id: todoId },
    data: { skipped: !todo.skipped },
  });
  revalidatePath("/todos", "layout");
}

export async function deleteTodo(todoId: string) {
  const user = await getCurrentUser();
  const todo = await prisma.todo.findUniqueOrThrow({ where: { id: todoId } });
  if (todo.userId !== user.id) throw new Error("Không có quyền xóa việc này");

  await prisma.todo.delete({ where: { id: todoId } });
  revalidatePath("/todos", "layout");
}

export async function setTodoReminder(todoId: string, formData: FormData) {
  const user = await getCurrentUser();
  const todo = await prisma.todo.findUniqueOrThrow({ where: { id: todoId } });
  if (todo.userId !== user.id) throw new Error("Không có quyền sửa việc này");

  const remindAt = parseDateTimeLocalVi(String(formData.get("remindAt") ?? ""));
  const repeatUntilCompleted = formData.get("repeatUntilCompleted") === "on";
  if (repeatUntilCompleted && !remindAt) {
    throw new Error("Hãy chọn thời gian nhắc trước khi bật lặp nhắc");
  }
  await prisma.todo.update({
    where: { id: todoId },
    data: { remindAt, remindedAt: null, repeatUntilCompleted: repeatUntilCompleted && !!remindAt },
  });
  revalidatePath("/todos", "layout");
}

export async function setTodoReminderAfter(todoId: string, minutes: number) {
  if (minutes !== 30 && minutes !== 60) throw new Error("Khoảng nhắc không hợp lệ");
  const user = await getCurrentUser();
  const todo = await prisma.todo.findUniqueOrThrow({ where: { id: todoId } });
  if (todo.userId !== user.id) throw new Error("Không có quyền sửa việc này");

  await prisma.todo.update({
    where: { id: todoId },
    data: {
      remindAt: new Date(Date.now() + minutes * 60_000),
      remindedAt: null,
      repeatUntilCompleted: false,
    },
  });
  revalidatePath("/todos", "layout");
}

export async function clearTodoReminder(todoId: string) {
  const user = await getCurrentUser();
  const todo = await prisma.todo.findUniqueOrThrow({ where: { id: todoId } });
  if (todo.userId !== user.id) throw new Error("Không có quyền sửa việc này");

  await prisma.todo.update({
    where: { id: todoId },
    data: { remindAt: null, remindedAt: null, repeatUntilCompleted: false },
  });
  revalidatePath("/todos", "layout");
}

export async function reorderTodoItems(date: string, orderedIds: string[]) {
  const user = await getCurrentUser();
  if (!isDateString(date) || new Set(orderedIds).size !== orderedIds.length) {
    throw new Error("Thứ tự việc cần làm không hợp lệ");
  }

  const currentTodos = await prisma.todo.findMany({
    where: { userId: user.id, date, completed: false, skipped: false },
    select: { id: true },
  });
  const currentIds = new Set(currentTodos.map((todo) => todo.id));
  if (orderedIds.length !== currentIds.size || orderedIds.some((id) => !currentIds.has(id))) {
    throw new Error("Danh sách việc cần làm đã thay đổi, hãy tải lại trang");
  }

  await prisma.$transaction(
    orderedIds.map((id, index) =>
      prisma.todo.update({ where: { id }, data: { sortOrder: index } }),
    ),
  );
  revalidatePath("/todos", "layout");
}
