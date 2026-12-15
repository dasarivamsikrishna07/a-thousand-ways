import { LoveExperience } from "@/components/LoveExperience";
import { INTRO, PERSONAL_MESSAGE, RECIPIENT_NAME, SENDER_NAME } from "@/content/message";
import dataset from "@/data/translations.json";
import { toParagraphs, type SurprisePayload } from "@/lib/message";
import { toClientEntries } from "@/lib/translations/client";
import type { TranslationDataset } from "@/lib/translations/schema";
import { display } from "./fonts";

const data = dataset as TranslationDataset;
const entries = toClientEntries(data);
const surprise: SurprisePayload = { recipient: RECIPIENT_NAME, sender: SENDER_NAME, paragraphs: toParagraphs(PERSONAL_MESSAGE) };

export default function Home() {
  return <LoveExperience entries={entries} displayFamily={display.style.fontFamily} attribution={data.attribution} intro={INTRO} surprise={surprise} />;
}
