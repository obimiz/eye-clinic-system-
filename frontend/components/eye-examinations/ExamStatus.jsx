import { Badge } from "@/components/ui/badge";
const styles={draft:"border-zinc-300 bg-zinc-50 text-zinc-700",in_progress:"border-blue-200 bg-blue-50 text-blue-700",completed:"border-emerald-200 bg-emerald-50 text-emerald-700",cancelled:"border-red-200 bg-red-50 text-red-700",amended:"border-violet-200 bg-violet-50 text-violet-700"};
export const examLabel=v=>v?.replaceAll("_"," ").replace(/\b\w/g,c=>c.toUpperCase())||"Unknown";
export default function ExamStatus({status}){return <Badge variant="outline" className={styles[status]}>{examLabel(status)}</Badge>}
