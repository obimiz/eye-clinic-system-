"use client";
import { useCallback, useEffect, useState } from "react";
import API from "@/lib/api";
import AppShell from "@/components/shared/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const money = (amount, currency = "NGN") => new Intl.NumberFormat("en-NG", { style: "currency", currency }).format((amount || 0) / 100);

export default function OrganizationPage(){
  const[data,setData]=useState(null);const[plans,setPlans]=useState([]);const[transactions,setTransactions]=useState([]);const[error,setError]=useState("");const[message,setMessage]=useState("");const[loading,setLoading]=useState("");
  const load = useCallback(async () => {
    try {
      const [tenantRes, plansRes, historyRes] = await Promise.allSettled([
        API.get("/saas/tenant"),
        API.get("/saas/billing/plans"),
        API.get("/saas/billing/transactions"),
      ]);
      if (tenantRes.status === "fulfilled") {
        setData(tenantRes.value.data);
        setError("");
      } else {
        setError(tenantRes.reason?.response?.data?.message || "Unable to load subscription");
      }
      if (plansRes.status === "fulfilled") setPlans(plansRes.value.data.plans || []);
      else setPlans([]);
      if (historyRes.status === "fulfilled") setTransactions(historyRes.value.data.transactions || []);
    } catch (e) {
      setError(e.response?.data?.message || "Unable to load subscription");
    }
  }, []);
  useEffect(()=>{const timer=window.setTimeout(()=>void load(),0);return()=>window.clearTimeout(timer)},[load]);
  useEffect(()=>{const timer=window.setTimeout(()=>{const params=new URLSearchParams(window.location.search);const transactionId=params.get("transaction_id");const txRef=params.get("tx_ref");if(transactionId&&txRef&&params.get("status")==="successful"){setLoading("confirm");API.post("/saas/billing/confirm",{transactionId,txRef}).then(()=>{setMessage("Subscription payment confirmed.");window.history.replaceState({},"","/organization");return load()}).catch(e=>setError(e.response?.data?.message||"Payment verification failed")).finally(()=>setLoading(""))}},0);return()=>window.clearTimeout(timer)},[load]);
  const checkout=async(plan,billingCycle)=>{setLoading(`${plan}-${billingCycle}`);setError("");try{const{data:result}=await API.post("/saas/billing/checkout",{plan,billingCycle});window.location.assign(result.checkoutUrl)}catch(e){setError(e.response?.data?.message||"Unable to start Flutterwave checkout");setLoading("")}};
  return <AppShell title="Organization & subscription">{error&&<p className="mb-3 rounded border border-red-200 bg-red-50 p-3 text-red-700">{error}</p>}{message&&<p className="mb-3 rounded border border-green-200 bg-green-50 p-3 text-green-700">{message}</p>}{loading==="confirm"&&<p className="mb-3">Verifying Flutterwave payment…</p>}{data&&<><div className="grid gap-4 md:grid-cols-2"><Card><CardContent className="space-y-2"><h2 className="text-lg font-semibold">{data.organization.name}</h2><p>Status: <span className="capitalize">{data.organization.status}</span></p><p>Plan: <span className="capitalize">{data.organization.plan}</span></p>{data.organization.trialEndsAt&&<p>Trial ends: {new Date(data.organization.trialEndsAt).toLocaleDateString("en-NG")}</p>}<p className="text-sm text-zinc-500">Workspace: {data.organization.slug}</p></CardContent></Card><Card><CardContent><h2 className="mb-3 text-lg font-semibold">Usage</h2><div className="space-y-2"><p>Branches: {data.usage.branches} / {data.limits.branches}</p><p>Staff: {data.usage.staff} / {data.limits.staff}</p><p>Total patients: {data.usage.patients}</p><p>Monthly patient allowance: {data.limits.monthlyPatients}</p></div></CardContent></Card></div><h2 className="mb-3 mt-7 text-xl font-semibold">Flutterwave subscription plans</h2>{plans.length?<div className="grid gap-4 md:grid-cols-3">{plans.map(item=><Card key={`${item.plan}-${item.billingCycle}`}><CardContent className="space-y-3"><h3 className="text-lg font-semibold capitalize">{item.plan}</h3><p className="text-2xl font-bold">{money(item.amount,item.currency)} <span className="text-sm font-normal">/{item.billingCycle}</span></p><p className="text-sm text-zinc-600">{item.limits.branches} branches · {item.limits.staff} staff · {item.limits.monthlyPatients} patients/month</p><Button disabled={Boolean(loading)} onClick={()=>checkout(item.plan,item.billingCycle)}>{loading===`${item.plan}-${item.billingCycle}`?"Opening Flutterwave…":"Subscribe"}</Button></CardContent></Card>)}</div>:<p className="rounded border bg-amber-50 p-3 text-amber-800">No Flutterwave plans are configured yet.</p>}<h2 className="mb-3 mt-7 text-xl font-semibold">Billing history</h2><Card><CardContent><div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left"><th className="py-3">Date</th><th>Plan</th><th>Amount</th><th>Status</th><th>Reference</th></tr></thead><tbody>{transactions.map(item=><tr className="border-b" key={item._id}><td className="py-3">{new Date(item.createdAt).toLocaleDateString("en-NG")}</td><td className="capitalize">{item.plan} · {item.billingCycle}</td><td>{money(item.amount,item.currency)}</td><td className="capitalize">{item.status}</td><td className="max-w-48 truncate">{item.txRef}</td></tr>)}</tbody></table>{!transactions.length&&<p className="py-6 text-center text-zinc-500">No billing transactions yet.</p>}</div></CardContent></Card></>}</AppShell>;
}
