export const freeResources = {
  "medicine-list": {
    title: "My medicine list",
    description: "A printable worksheet to keep your medicines and important questions together.",
    introduction:
      "Use this worksheet to record the medicines you use and take it to your next pharmacy or healthcare appointment.",
    sections: [
      {
        title: "My details",
        lines: ["Name", "Date updated", "Allergies or past reactions"],
      },
      {
        title: "Medicines I use",
        lines: [
          "Medicine name and strength",
          "Directions on the label",
          "Reason for use (if known)",
          "Prescriber or pharmacy",
          "Add another medicine",
          "Add another medicine",
          "Add another medicine",
        ],
      },
      {
        title: "Questions for my pharmacist",
        lines: ["", "", ""],
      },
    ],
    note: "This worksheet is for recording information. It does not replace the directions on your medicine or advice from a pharmacist or doctor.",
  },
  "pharmacy-visit": {
    title: "Getting ready for a pharmacy visit",
    description: "A short checklist to help you prepare for a conversation with a pharmacist.",
    introduction:
      "A little preparation can help you explain what you need. Bring what you have; the pharmacist can help if you are unsure about anything.",
    sections: [
      {
        title: "What to bring",
        lines: [
          "Your prescription, if you have one",
          "The medicine pack or a clear photo of its label",
          "A list of medicines and supplements you use",
          "Details of any allergies or past reactions",
          "Relevant health information you want to share",
        ],
      },
      {
        title: "What to note down",
        lines: [
          "What you would like help with",
          "When the issue started (if relevant)",
          "Questions you want to ask",
          "How the pharmacy can contact you",
        ],
      },
      {
        title: "My questions",
        lines: ["", "", ""],
      },
    ],
    note: "This checklist is general information, not a diagnosis or treatment plan. Follow your medicine label and ask a pharmacist or doctor before changing how you use a medicine.",
  },
} as const;

export type FreeResourceId = keyof typeof freeResources;

export function isFreeResourceId(value: string): value is FreeResourceId {
  return Object.hasOwn(freeResources, value);
}
