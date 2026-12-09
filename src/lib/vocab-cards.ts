import { prisma } from "@/lib/prisma";
import { normalizeTerm, type VocabWord } from "@/lib/vocab-types";

/**
 * Nối phần học từ vựng với bộ thẻ, để từ học hàng ngày tự quay lại trong phần
 * ôn tập theo lịch SM-2 sẵn có.
 *
 * Thẻ vừa tạo xuất hiện trong danh sách ôn ngay lập tức, vì `getDueCards` ở
 * `src/lib/decks.ts` coi thẻ chưa có ReviewLog là đến hạn. Không cần đặt lịch
 * thủ công cho thẻ mới.
 */

export const DAILY_DECK_NAME = "Từ vựng hàng ngày";

const DAILY_DECK_DESCRIPTION =
  "Các từ đã học ở mục Học từ vựng hàng ngày. Bộ thẻ này được app tạo và bổ sung tự động.";

/** Lấy bộ thẻ hàng ngày của một người, tạo mới ở lần đầu cần tới. */
async function getOrCreateDailyDeck(userId: string) {
  const existing = await prisma.deck.findFirst({
    where: { ownerId: userId, name: DAILY_DECK_NAME },
    select: { id: true },
  });
  if (existing) return existing;

  return prisma.deck.create({
    data: {
      name: DAILY_DECK_NAME,
      description: DAILY_DECK_DESCRIPTION,
      ownerId: userId,
      isPublic: false,
    },
    select: { id: true },
  });
}

/**
 * Model Card không có chỗ cho partOfSpeech, synonyms và context. Ba trường đó
 * ở lại trong dữ liệu buổi học, không mất đi. Thẻ là bản chiếu gọn để ôn, cố ý
 * không phải bản sao đầy đủ của từ.
 */
function toCardData(word: VocabWord) {
  const example = [word.exampleEn, word.exampleVi].filter(Boolean).join("\n\n");
  return {
    term: word.term.trim(),
    ipa: word.ipa.trim() || null,
    meaning: word.meaningVi.trim(),
    example: example || null,
  };
}

export type CardLink = { termKey: string; cardId: string };

/**
 * Tạo thẻ cho những từ chưa có, và trả về ánh xạ từ khoá từ sang id thẻ.
 *
 * Từ đã có thẻ từ buổi trước thì dùng lại thẻ cũ, không tạo thẻ thứ hai, để
 * lịch SM-2 của nó không bị đặt lại về đầu.
 *
 * @param alreadyLinked Khoá từ đã có `cardId` trong VocabLearnedWord, kèm id đó.
 */
export async function ensureCardsForWords(
  userId: string,
  words: VocabWord[],
  alreadyLinked: Map<string, string>,
): Promise<CardLink[]> {
  const deck = await getOrCreateDailyDeck(userId);

  // Thẻ có thể đã bị xoá cùng bộ thẻ cũ, nên phải hỏi lại database chứ không
  // tin thẳng vào cardId đang lưu.
  const knownIds = [...alreadyLinked.values()];
  const liveIds = new Set(
    knownIds.length === 0
      ? []
      : (
          await prisma.card.findMany({
            where: { id: { in: knownIds } },
            select: { id: true },
          })
        ).map((card) => card.id),
  );

  const links: CardLink[] = [];

  for (const word of words) {
    const termKey = normalizeTerm(word.term);
    const linkedId = alreadyLinked.get(termKey);

    if (linkedId && liveIds.has(linkedId)) {
      links.push({ termKey, cardId: linkedId });
      continue;
    }

    // Cũng kiểm tra theo tên thẻ, phòng trường hợp người dùng tự thêm từ đó vào
    // bộ thẻ bằng tay trước khi học.
    const sameTerm = await prisma.card.findFirst({
      where: { deckId: deck.id, term: word.term.trim() },
      select: { id: true },
    });
    if (sameTerm) {
      links.push({ termKey, cardId: sameTerm.id });
      continue;
    }

    const created = await prisma.card.create({
      data: { deckId: deck.id, ...toCardData(word) },
      select: { id: true },
    });
    links.push({ termKey, cardId: created.id });
  }

  return links;
}
