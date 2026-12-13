import districts from "./districts.json" with { type: "json" };
import { z } from "zod";

export { districts };
export const choices = {
  gender: ["Male", "Female"],
  role: ["DYC", "JDYC", "Samithi Youth Co-ordinator", "Active Youth"],
  skill: ["Tech Support", "Vedam", "Bhajan", "Singing", "Drama", "Others", "None"],
  accommodation: ["Yes", "No"],
  accommodationType: ["Dormitory with Bunker Bed", "Normal Shared Room", "Non Luxury Shared Room", "Luxury Shared Room", "None"],
  visited: ["This is my first visit", "Once", "More than once"],
};

const date = z.string().date();
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export const registrationSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  gender: z.enum(choices.gender),
  age: z.string().regex(/^[1-9]\d$/),
  mobile: z.string().regex(/^\d{10}$/),
  email: z.string().trim().email().max(254),
  saiConnectId: z.string().trim().max(80),
  district: z.string(),
  samithi: z.string(),
  role: z.enum(choices.role),
  skill: z.enum(choices.skill),
  otherSkill: z.string().trim().optional(),
  arrivalDate: date,
  arrivalTime: time,
  departureDate: date,
  departureTime: time,
  accommodation: z.enum(choices.accommodation),
  accommodationType: z.enum(choices.accommodationType),
  visited: z.enum(choices.visited),
}).superRefine((entry, ctx) => {
  if (entry.skill === "Others" && (!entry.otherSkill || entry.otherSkill.length > 120)) {
    ctx.addIssue({ code: "custom", path: ["otherSkill"], message: "Enter your skill in 120 characters or fewer." });
  }
  if (!Object.hasOwn(districts, entry.district) || !districts[entry.district].includes(entry.samithi)) {
    ctx.addIssue({ code: "custom", path: ["samithi"], message: "Select a Samithi for your district." });
  }
  if (entry.departureDate + entry.departureTime < entry.arrivalDate + entry.arrivalTime) {
    ctx.addIssue({ code: "custom", path: ["departureDate"], message: "Departure must be on or after arrival." });
  }
  if ((entry.accommodation === "Yes") === (entry.accommodationType === "None")) {
    ctx.addIssue({ code: "custom", path: ["accommodationType"], message: "Select an accommodation type if required." });
  }
});

export const fields = {
  id: "Registration ID", submittedAt: "Submitted At (IST)", fullName: "Full Name", gender: "Gender",
  age: "Age (2 digits)", mobile: "Mobile Number (WhatsApp)", email: "Email ID", saiConnectId: "Sai Connect ID (Optional)",
  district: "District", samithi: "Samithi / Bhajan Mandali", role: "Role in the Organisation",
  skill: "Skill Set (Select One)", arrivalDate: "Arrival Date to Parthi", arrivalTime: "Arrival Time (24-Hr HH:MM, IST)",
  departureDate: "Departure Date from Parthi", departureTime: "Departure Time (24-Hr HH:MM, IST)",
  accommodation: "Accommodation Required", accommodationType: "Type of Accommodation",
  visited: "Have you ever visited Prashanthi Nilayam?",
};
