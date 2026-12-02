"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import API from "@/lib/api";
export default function NotificationBell() { const [count, setCount] = useState(0); useEffect(() => { let active = true; const load = () => API.get("/notifications/unread-count").then(r => { if (active) setCount(r.data.count || 0); }).catch(() => {}); load(); const timer = setInterval(load, 60000); return () => { active = false; clearInterval(timer); }; }, []); return <Link href="/notifications" aria-label={`${count} unread notifications`} title="Notifications" className="relative rounded-lg p-2 text-zinc-600 hover:bg-zinc-100"><Bell className="size-5"/>{count > 0 && <span className="absolute -right-0.5 -top-0.5 min-w-4 rounded-full bg-red-600 px-1 text-center text-[10px] font-semibold text-white">{count > 99 ? "99+" : count}</span>}</Link>; }
