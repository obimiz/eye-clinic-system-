import { Badge } from "@/components/ui/badge";
export const prescriptionLabel = (status = "draft") => status.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());
export default function PrescriptionStatus({ status }) { return <Badge variant={status === "issued" ? "default" : status === "voided" ? "destructive" : "secondary"}>{prescriptionLabel(status)}</Badge>; }
