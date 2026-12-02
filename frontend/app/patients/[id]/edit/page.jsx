"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import API from "@/lib/api";
import AppShell from "@/components/shared/AppShell";
import PatientForm from "@/components/patients/PatientForm";

export default function EditPatientPage(){const{id}=useParams(),router=useRouter(),[patient,setPatient]=useState(null),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState("");useEffect(()=>{API.get(`/patients/${id}`).then(({data})=>setPatient(data.patient)).catch(e=>setError(e.response?.data?.message||"Unable to load patient")).finally(()=>setLoading(false))},[id]);const save=async(payload)=>{setSaving(true);setError("");try{await API.patch(`/patients/${id}`,payload);router.push(`/patients/${id}`)}catch(e){setError(e.response?.data?.message||"Unable to update patient")}finally{setSaving(false)}};return <AppShell title="Edit patient">{loading?<div className="h-96 animate-pulse rounded-xl bg-zinc-100"/>:patient?<div className="mx-auto max-w-6xl"><PatientForm initialValue={{...patient,dateOfBirth:patient.dateOfBirth?.slice(0,10)}} onSubmit={save} saving={saving} error={error} submitLabel="Save changes"/></div>:<p className="text-red-600">{error}</p>}</AppShell>}
