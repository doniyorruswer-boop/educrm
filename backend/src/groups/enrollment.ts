import { BadRequestException } from "@nestjs/common";
import { Group } from "@prisma/client";
import { lockRow, Tx } from "../finance/ledger";

/** The one way into a group: checks the room, enrolls and writes the history together. */
export async function enrollStudent(
  tx: Tx,
  group: Pick<Group, "id" | "roomId">,
  studentId: string,
  reason: string,
  action = "ENROLLED"
) {
  const groupId = group.id;
  await lockRow(tx, "Group", groupId);
  const where = { groupId_studentId: { groupId, studentId } };
  const current = await tx.groupEnrollment.findUnique({ where, include: { student: true } });
  if (current?.isActive) return current;

  const room = group.roomId ? await tx.room.findUnique({ where: { id: group.roomId } }) : null;
  if (room && room.capacity > 0) {
    const taken = await tx.groupEnrollment.count({ where: { groupId, isActive: true } });
    if (taken >= room.capacity) {
      throw new BadRequestException(
        `Guruh xonasi sig'imi (${room.capacity} nafar) to'lgan. Yangi o'quvchi qo'shib bo'lmaydi`
      );
    }
  }
  const enrollment = await tx.groupEnrollment.upsert({
    where,
    update: { isActive: true },
    create: { groupId, studentId },
    include: { student: true },
  });
  await tx.enrollmentHistory.create({ data: { studentId, groupId, action, reason } });
  return enrollment;
}
