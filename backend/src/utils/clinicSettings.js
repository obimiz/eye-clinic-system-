import ClinicSettings from "../models/clinicSettings.model.js";
import Organization from "../models/organization.model.js";

const clone = value => JSON.parse(JSON.stringify(value));
export const getOrCreateClinicSettings = async organizationId => {
  let settings = await ClinicSettings.findOne({ organization: organizationId });
  if (!settings) settings = await ClinicSettings.create({ organization: organizationId, ...clone(ClinicSettings.defaults) });
  return settings;
};
export const publicClinicSettings = settings => settings?.toObject ? settings.toObject() : settings;
export const getClinicPrintProfile = async organizationId => {
  const [org, settings] = await Promise.all([Organization.findById(organizationId).lean(), getOrCreateClinicSettings(organizationId)]);
  return { name: org?.name || "Clinic", phone: org?.phone || "", email: org?.billingEmail || "", logoUrl: settings.branding?.logoUrl || org?.settings?.logoUrl || "", address: settings.address || {}, currency: settings.billing?.currencyCode || org?.currency || "NGN", timezone: settings.preferences?.timezone || org?.timezone || "Africa/Lagos" };
};
