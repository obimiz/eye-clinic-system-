"use client";
import { useParams } from "next/navigation"; import SettingsSection from "@/components/settings/SettingsSection";
export default function Page(){const {section}=useParams(); const key=section==="working-hours"?"workingHours":section; return <SettingsSection section={key}/>}
