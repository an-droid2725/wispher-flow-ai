const ISSUE_PATTERNS = [
  {
    category: "Water supply disruption",
    priority: "High",
    department: "Municipal Water Supply Department",
    subject: "Urgent request to restore the interrupted water supply",
    matches: /\b(water|paani|jal|supply|tap)\b/i,
    duration: /\b(?:for|since|pichle|pichhle|past|last)\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten|ek|do|teen|char|chaar)\s*(day|din|week|hafta|hafte|month|mahina|mahine)s?\b/i,
  },
  {
    category: "Streetlight repair",
    priority: "Medium",
    department: "Municipal Street Lighting Department",
    subject: "Request to repair non-functional streetlights",
    matches: /\b(street\s*lights?|streetlights?|light|lights|lamp|lamps|roshni)\b/i,
  },
  {
    category: "Road maintenance",
    priority: "Medium",
    department: "Municipal Roads and Works Department",
    subject: "Request for inspection and repair of the road",
    matches: /\b(road|roads|pothole|potholes|sadak|gaddha|gadde)\b/i,
  },
  {
    category: "Waste collection",
    priority: "Medium",
    department: "Municipal Sanitation Department",
    subject: "Request for timely waste collection and sanitation",
    matches: /\b(garbage|rubbish|waste|kooda|kachra|sanitation|safai)\b/i,
  },
  {
    category: "Drainage and sewage",
    priority: "High",
    department: "Municipal Drainage Department",
    subject: "Urgent request to address the drainage issue",
    matches: /\b(drain|drainage|sewage|sewer|naala|nala|overflow)\b/i,
  },
];

const NUMBER_WORDS = {
  one: "1", two: "2", three: "3", four: "4", five: "5", six: "6",
  seven: "7", eight: "8", nine: "9", ten: "10", ek: "1", do: "2",
  teen: "3", char: "4", chaar: "4",
};

const DEFAULT_SCHEMES = [
  {
    id: "nsp",
    name: "National Scholarship Portal (NSP)",
    description: "A starting point to explore central and participating state scholarships for students.",
    tag: "Class 12 students",
    department: "National Scholarship Portal",
    subject: "Request for consideration under an eligible student scholarship scheme",
  },
  {
    id: "post-matric",
    name: "Post-Matric Scholarship",
    description: "Explore applicable post-matric support; available schemes and criteria vary by state and category.",
    tag: "Income criteria vary",
    department: "Scholarship and Student Welfare Department",
    subject: "Request for guidance on post-matric scholarship support",
  },
  {
    id: "state-merit",
    name: "State Merit Scholarship",
    description: "Check your state portal for current merit-based awards and application timelines.",
    tag: "State-specific",
    department: "State Scholarship Department",
    subject: "Request for guidance on state merit scholarship opportunities",
  },
];

function firstMatch(text, patterns) {
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) return match;
  }
  return null;
}

function cleanValue(value) {
  return value?.replace(/^[\s,.:;/-]+|[\s,.:;/-]+$/g, "").replace(/\s+/g, " ").trim() ?? "";
}

function extractName(text) {
  const match = firstMatch(text, [
    /(?:my name is|name is|i am|i'm|mera naam|naam hai)\s+([a-z][a-z .'-]{1,39}?)(?=\s+(?:and|i live|from|mera|my|phone|mobile|contact|ward|pincode|pin|class|income|family|hai|hoon|hu|ke|ki|ka|se|mein|me|par|near|address)\b|[,.;!?]|$)/i,
  ]);
  return match ? cleanValue(match[1]) : "";
}

function extractAddress(text) {
  const match = firstMatch(text, [
    /(?:my address is|address is|i live at|i live in|i stay at|i stay in|mera pata|main rehta hoon|main rehti hoon)\s+(.+?)(?=\s+(?:my name|phone|mobile|contact|ward|pincode|pin code|pin\b|income|family income|class|issue|problem|water|paani|streetlights?|lights?)\b|[,.;!?]|$)/i,
  ]);
  return match ? cleanValue(match[1]) : "";
}

function extractIncome(text) {
  const match = firstMatch(text, [
    /(?:annual\s+)?(?:family|household|parivar|ghar)\s*(?:ki\s*)?(?:annual\s*)?(?:income|aay|kamai)\s*(?:is|of|around|about|hai|lagbhag|:)?\s*(?:rs\.?|inr|₹)?\s*([\d,]+(?:\.\d+)?\s*(?:lakh|lac|lakhs|lacs|crore|cr|thousand|k)?)/i,
    /(?:income|aay|kamai)\s*(?:is|of|around|about|hai|lagbhag|:)?\s*(?:rs\.?|inr|₹)?\s*([\d,]+(?:\.\d+)?\s*(?:lakh|lac|lakhs|lacs|crore|cr|thousand|k)?)/i,
    /(?:under|below|less than|kam|se kam)\s*(?:rs\.?|inr|₹)?\s*([\d,]+(?:\.\d+)?\s*(?:lakh|lac|lakhs|lacs|crore|cr|thousand|k)?)/i,
  ]);
  if (!match) return "";
  const raw = cleanValue(match[1]);
  return /^(?:rs\.?|inr|₹)$/i.test(raw) ? "" : `₹${raw}`;
}

function extractClassLevel(text) {
  const match = firstMatch(text, [
    /\b(?:class|grade|standard|std\.?)\s*(?:12| XII|xii|12th|twelfth|11|xi|11th|10|x|10th|college|graduation|undergraduate|postgraduate|pg)\b/i,
    /\b(?:12th|class twelve|class 12|barahvi|barvi|11th|class 11|10th|class 10|college|undergraduate|postgraduate|pg)\b/i,
  ]);
  if (!match) return "";
  const value = match[0].toLowerCase().replace(/\s+/g, " ").trim();
  if (/\b(?:12|xii|twelfth|barahvi|barvi)\b/i.test(value)) return "Class 12";
  if (/\b(?:11|xi)\b/i.test(value)) return "Class 11";
  if (/\b(?:10|x)\b/i.test(value)) return "Class 10";
  if (value.includes("postgraduate") || value === "pg") return "Postgraduate";
  if (value.includes("college") || value.includes("undergraduate")) return "College / undergraduate";
  return cleanValue(match[0]);
}

function extractDetails(text) {
  const result = {};
  const phone = firstMatch(text, [/(?:\+91[\s-]?)?([6-9]\d{9})\b/]);
  const pincode = firstMatch(text, [/\b(?:pin\s*code|pincode|pin)\s*(?:is|hai|:|-)?\s*(\d{6})\b/i]);
  const ward = firstMatch(text, [/\b(?:ward|ward number|ward no\.?)\s*(?:number|no\.?)?\s*(?:is|hai|:|-)?\s*(\d{1,3})\b/i]);
  const issueType = ISSUE_PATTERNS.find((item) => item.matches.test(text));

  if (phone) result.phone = phone[1];
  if (pincode) result.pincode = pincode[1];
  if (ward) result.ward = ward[1];

  const name = extractName(text);
  if (name) result.applicantName = name;
  const address = extractAddress(text);
  if (address) result.streetAddress = address;
  const income = extractIncome(text);
  if (income) result.familyIncome = income;
  const classLevel = extractClassLevel(text);
  if (classLevel) result.classLevel = classLevel;

  if (issueType) {
    result.category = issueType.category;
    result.issue = issueType.category;
    result.priority = issueType.priority;
    result.department = issueType.department;
    result.subject = issueType.subject;
    const duration = text.match(issueType.duration);
    if (duration) {
      const count = NUMBER_WORDS[duration[1].toLowerCase()] ?? duration[1];
      result.duration = `${count} ${duration[2].toLowerCase()}${count === "1" ? "" : "s"}`;
    }
    if (issueType.category === "Water supply disruption" && /\b(urgent|emergency|severe|critical|bahut zaroori)\b/i.test(text)) {
      result.priority = "High";
    }
  } else {
    result.category = cleanValue(firstMatch(text, [/\b(?:issue|problem|complaint|samasya)\s+(?:is|hai|about|of)\s+([^,.!?]+)/i])?.[1] ?? "");
    result.issue = result.category;
  }
  if (/\b(urgent|emergency|severe|critical|unsafe|dangerous|exposed wire|open manhole)\b/i.test(text)) {
    result.priority = "High";
  }
  return result;
}

function formalBody(data, mode) {
  if (mode === "welfare") {
    const education = data.classLevel ? ` I am currently studying in ${data.classLevel}.` : "";
    const income = data.familyIncome ? ` My family’s annual income is approximately ${data.familyIncome}.` : "";
    const scheme = data.schemeName ? ` I am interested in learning whether I may apply for ${data.schemeName}.` : "";
    return `I am writing to request information and consideration for the student scholarship opportunities for which I may be eligible.${education}${income}${scheme} I would be grateful for guidance on the applicable eligibility criteria, required documents, and the application process. I am willing to provide any further information or supporting documents required.`;
  }

  if (!data.issue && !data.category) {
    return "I am writing to bring a civic matter to your attention and respectfully request your assistance. Please review my application and advise me on the appropriate next steps.";
  }

  const issue = (data.issue || data.category).toLowerCase();
  const duration = data.duration ? ` This has continued for ${data.duration}` : "";
  let action = "inspect the matter and arrange the necessary remedial action at the earliest convenience.";
  if (/water/i.test(issue)) action = "inspect the supply line and restore a regular water supply as soon as possible.";
  if (/streetlight/i.test(issue)) action = "inspect and repair or replace the non-functional streetlights at the earliest opportunity.";
  if (/road/i.test(issue)) action = "inspect the road and arrange the necessary repairs to ensure safe passage.";
  if (/waste/i.test(issue)) action = "arrange timely waste collection and take the necessary sanitation measures.";
  if (/drainage/i.test(issue)) action = "inspect the drainage system and arrange prompt corrective work.";
  const location = data.streetAddress ? ` at ${data.streetAddress}` : "";
  const ward = data.ward ? ` in Ward ${data.ward}` : "";
  const pincode = data.pincode ? ` (PIN ${data.pincode})` : "";
  const ask = data.priority === "High" ? " I respectfully request that this matter be treated as a priority." : "";
  return `I wish to bring a ${issue} concern${location}${ward}${pincode} to your attention.${duration ? `${duration}.` : ""} I respectfully request that your department ${action}${ask} I would appreciate an update on the action taken.`;
}

export function extractFormData(text, mode = "civic") {
  const extracted = extractDetails(text);
  if (mode === "welfare") {
    const scholarshipMentioned = /\b(scholarship|scholar|student|study|studies|education|padhai|vidyarthi|financial aid)\b/i.test(text);
    return {
      ...extracted,
      category: scholarshipMentioned ? "Scholarship assistance" : extracted.category,
      issue: scholarshipMentioned ? "Scholarship assistance" : extracted.issue,
      priority: "",
      department: "National Scholarship Portal",
      subject: "Request for information on eligible scholarship opportunities",
    };
  }
  return extracted;
}

export function mergeFormData(current, incoming) {
  const merged = { ...current };
  for (const [key, value] of Object.entries(incoming)) {
    if (typeof value === "string" && value.trim()) merged[key] = value.trim();
  }
  return merged;
}

export function getMissingField(data, mode) {
  const required = mode === "welfare"
    ? [
        ["applicantName", "Aapka naam kya likhun? / What name should appear on the application?"],
        ["phone", "What 10-digit mobile number can the department use to contact you?"],
        ["streetAddress", "What is your house number and street or locality?"],
        ["pincode", "What is your 6-digit PIN code?"],
        ["classLevel", "Which class or course are you currently studying?"],
        ["familyIncome", "What is your approximate annual family income? An estimate is fine."],
      ]
    : [
        ["applicantName", "Aapka naam kya likhun? / What name should appear on the application?"],
        ["phone", "What 10-digit mobile number can the department use to contact you?"],
        ["streetAddress", "What is your house number and street or locality?"],
        ["ward", "Aapka ward number kya hai? / What is your ward number?"],
        ["pincode", "What is your 6-digit PIN code?"],
        ["issue", "Could you briefly describe the issue you want the department to address?"],
      ];
  return required.find(([key]) => !data[key]?.trim())?.[1] ?? "";
}

export function getSchemes(data) {
  return DEFAULT_SCHEMES.map((scheme, index) => {
    let tag = scheme.tag;
    if (data.classLevel === "Class 12" && index === 0) tag = "Relevant study level";
    if (data.familyIncome && index === 1) tag = "Check income criteria";
    return { ...scheme, tag };
  });
}

export function getFormalLetter(data, mode) {
  const isWelfare = mode === "welfare";
  const subject = data.subject || (isWelfare
    ? "Request for information on eligible scholarship opportunities"
    : "Request for assistance with a civic matter");
  return [
    `${isWelfare ? "The Scholarship Officer" : "The Municipal Grievance Officer"}`,
    data.department || (isWelfare ? "National Scholarship Portal" : "Municipal Corporation"),
    "",
    `Subject: ${subject}`,
    "",
    "Respected Sir/Madam,",
    "",
    formalBody(data, mode),
    "",
    "Thank you for your time and consideration.",
    "",
    "Yours sincerely,",
    data.applicantName || "[Applicant name]",
    data.phone ? `Contact: ${data.phone}` : "",
    data.streetAddress || "",
    data.pincode ? `PIN: ${data.pincode}` : "",
    data.ward && !isWelfare ? `Ward: ${data.ward}` : "",
  ].filter((line) => line !== "").join("\n");
}

export function sanitizeParsedData(parsed, mode) {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new TypeError("The AI response was not a form-data object.");
  }
  const allowed = new Set([
    "applicantName", "phone", "streetAddress", "ward", "pincode", "familyIncome",
    "classLevel", "category", "issue", "priority", "duration", "department",
    "subject", "schemeName",
  ]);
  const result = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (allowed.has(key) && typeof value === "string" && value.trim()) {
      result[key] = value.trim().slice(0, 240);
    }
  }
  if (result.phone && !/^(?:\+91)?[6-9]\d{9}$/.test(result.phone.replace(/[\s-]/g, ""))) delete result.phone;
  if (result.pincode && !/^\d{6}$/.test(result.pincode)) delete result.pincode;
  if (mode === "welfare") {
    delete result.priority;
    delete result.ward;
  }
  return result;
}

export async function extractWithAI(text, mode, apiKey) {
  if (!apiKey?.trim()) throw new Error("An API key is required for AI parsing.");
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey.trim()}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `Extract only details explicitly stated by the user into a JSON object. Translate casual Hindi, Hinglish or English into concise, polite formal English for an Indian ${mode === "welfare" ? "scholarship application" : "municipal complaint"}. Do not invent or infer personal details, address, ward, phone, PIN, income or class. Omit unknown fields. Allowed string keys: applicantName, phone, streetAddress, ward, pincode, familyIncome, classLevel, category, issue, priority, duration, department, subject, schemeName. Use 6-digit pincode, 10-digit Indian phone, priority High/Medium/Normal. Return a JSON object only.`,
        },
        { role: "user", content: text },
      ],
    }),
  });
  if (!response.ok) {
    const message = response.status === 401
      ? "The AI API key was not accepted."
      : `AI parsing could not be completed (HTTP ${response.status}).`;
    throw new Error(message);
  }
  const payload = await response.json();
  const content = payload.choices?.[0]?.message?.content;
  if (typeof content !== "string") throw new Error("The AI service returned no form data.");
  let parsed;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error("The AI service returned unreadable form data.");
  }
  return sanitizeParsedData(parsed, mode);
}
