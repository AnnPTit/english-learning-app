import { getCurrentUser } from '@/lib/current-user';
import VocabularyClient from './vocabulary-client';
export const dynamic='force-dynamic';
export default async function VocabularyPage(){ await getCurrentUser(); return <VocabularyClient/>; }
