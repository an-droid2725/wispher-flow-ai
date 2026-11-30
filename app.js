import {
  extractFormData,
  extractWithAI,
  getFormalLetter,
  getMissingField,
  getSchemes,
  mergeFormData,
} from "./extractFormData.js";

const $ = (selector) => document.querySelector(selector);
const transcript = $("#transcript");
const modeButtons = [...document.querySelectorAll(".mode-tab")];
const formFields = [
  "applicantName", "phone", "streetAddress", "ward", "pincode", "issue",
  "familyIncome", "classLevel",
];
const state = {
  mode: "civic",
  data: {},
  recognition: null,
  isListening: false,
  manualStop: false,
  liveTimer: null,
  toastTimer: null,
  key: sessionStorage.getItem("janvaani-openai-key") || "",
};

const presets = {
  water: {
    mode: "civic",
    text: "Pichle 4 din se hamare ghar mein paani nahi aa raha hai. Please jaldi help kijiye.",
  },
  scholarship: {
    mode: "welfare",
    text: "I am a Class 12 student looking for income-based scholarships. Please help me find schemes I may be eligible for.",
  },
  lights: {
    mode: "civic",
    text: "The streetlights near our local park have been broken for several days. It feels unsafe to walk there after dark.",
  },
};

function formatDate(date) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function makeReferenceId() {
  const day = new Date().toISOString().slice(2, 10).replaceAll("-", "");
  const suffix = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `JV-${day}-${suffix}`;
}

const referenceId = makeReferenceId();
$("#reference-id").textContent = referenceId;
$("#current-date").textContent = formatDate(new Date());

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(state.toastTimer);
  state.toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 3600);
}

function setMode(mode) {
  state.mode = mode;
  modeButtons.forEach((button) => {
    const active = button.dataset.mode === mode;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-selected", String(active));
  });
  $("#doc-kicker").textContent = mode === "welfare" ? "STUDENT WELFARE SERVICES" : "MUNICIPAL CORPORATION";
  $("#department-name").textContent = mode === "welfare" ? "Scholarship Assistance Application" : "Application for Civic Assistance";
  $("#to-department").textContent = mode === "welfare" ? "The Scholarship Officer" : "The Municipal Grievance Officer";
  $("#to-location").textContent = mode === "welfare" ? "National Scholarship Portal" : "Municipal Corporation";
  $("#route-name").textContent = mode === "welfare" ? "National Scholarship Portal" : (state.data.department || "Municipal Grievance Cell");
  $("#issue-label").textContent = mode === "welfare" ? "Matched scheme / purpose" : "Issue category";
  $("#income-detail").hidden = mode !== "welfare";
  $("#class-detail").hidden = mode !== "welfare";
  $("#schemes-section").hidden = mode !== "welfare";
  $("#transcript").placeholder = mode === "welfare"
    ? "For example: I am in Class 12 and looking for scholarships based on family income…"
    : "For example: Pichle 4 din se hamare ghar mein paani nahi aa raha…";
  render();
}

function pulse(element) {
  element.classList.remove("is-populated");
  void element.offsetWidth;
  element.classList.add("is-populated");
}

function updateValue(field, value, shouldPulse = false) {
  const element = $(`#field-${field}`);
  if (!element || !value) return;
  if (element.textContent !== value && shouldPulse) pulse(element);
  element.textContent = value;
  element.classList.remove("is-empty");
}

function renderSchemes() {
  if (state.mode !== "welfare") return;
  const list = $("#scheme-list");
  list.replaceChildren();
  getSchemes(state.data).forEach((scheme) => {
    const card = document.createElement("article");
    card.className = "scheme-card";
    const top = document.createElement("div");
    top.className = "scheme-card-top";
    const heading = document.createElement("h4");
    heading.textContent = scheme.name;
    const tag = document.createElement("span");
    tag.className = "scheme-tag";
    tag.textContent = scheme.tag;
    top.append(heading, tag);
    const description = document.createElement("p");
    description.textContent = scheme.description;
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Auto-fill application →";
    button.addEventListener("click", () => selectScheme(scheme));
    card.append(top, description, button);
    list.append(card);
  });
}

function selectScheme(scheme) {
  state.data = mergeFormData(state.data, {
    schemeName: scheme.name,
    department: scheme.department,
    subject: scheme.subject,
    category: "Scholarship assistance",
    issue: "Scholarship assistance",
  });
  render(true);
  showToast(`${scheme.name} added to your application draft.`);
}

function getCompleteness() {
  const required = state.mode === "welfare"
    ? ["applicantName", "phone", "streetAddress", "pincode", "classLevel", "familyIncome"]
    : ["applicantName", "phone", "streetAddress", "ward", "pincode", "issue"];
  const filled = required.filter((key) => Boolean(state.data[key]?.trim())).length;
  return { filled, total: required.length, percent: Math.round((filled / required.length) * 100) };
}

function render(shouldPulse = false) {
  for (const field of formFields) {
    const value = state.data[field];
    const element = $(`#field-${field}`);
    if (!element) continue;
    if (value) {
      updateValue(field, value, shouldPulse);
    } else {
      element.textContent = "Awaiting details";
      element.classList.add("is-empty");
    }
  }
  const data = state.data;
  const subject = data.subject || (state.mode === "welfare"
    ? "Request for information on eligible scholarship opportunities"
    : "Request for assistance with a civic matter");
  const subjectElement = $("#field-subject");
  if (subjectElement.textContent !== subject && shouldPulse) pulse(subjectElement);
  subjectElement.textContent = subject;
  subjectElement.classList.remove("is-empty");

  const body = buildBody(data);
  const bodyElement = $("#field-body");
  if (bodyElement.textContent !== body && shouldPulse) pulse(bodyElement);
  bodyElement.textContent = body;
  bodyElement.classList.toggle("is-empty", !data.issue && !data.category && state.mode === "civic");
  $("#field-signature").textContent = data.applicantName || "Applicant name";
  $("#field-signature").classList.toggle("is-empty", !data.applicantName);
  $("#route-name").textContent = state.mode === "welfare"
    ? (data.department || "National Scholarship Portal")
    : (data.department || "Municipal Grievance Cell");
  const priority = $("#priority-badge");
  const priorityText = state.mode === "welfare" ? "PRIORITY: —" : `PRIORITY: ${data.priority || "Normal"}`;
  priority.textContent = priorityText;
  priority.className = "priority-badge";
  if (state.mode !== "welfare" && data.priority === "High") priority.classList.add("priority-high");
  else if (state.mode !== "welfare" && data.priority === "Medium") priority.classList.add("priority-medium");
  else if (state.mode !== "welfare") priority.classList.add("priority-normal");

  const { filled, total, percent } = getCompleteness();
  $("#completion-label").innerHTML = `${percent}% <small>complete</small>`;
  $("#progress-fill").style.width = `${percent}%`;
  $("#completion-progress").setAttribute("aria-valuenow", String(percent));
  $("#completion-detail").textContent = percent === 100
    ? "All key details added — review your draft"
    : filled
      ? `${filled} of ${total} key details added`
      : "Add your details to get started";
  renderSchemes();
}

function buildBody(data) {
  if (state.mode === "welfare") {
    const education = data.classLevel ? ` I am currently studying in ${data.classLevel}.` : "";
    const income = data.familyIncome ? ` My family’s annual income is approximately ${data.familyIncome}.` : "";
    const scheme = data.schemeName ? ` I am interested in learning whether I may apply for ${data.schemeName}.` : "";
    return `I am writing to request information and consideration for the student scholarship opportunities for which I may be eligible.${education}${income}${scheme} I would be grateful for guidance on the applicable eligibility criteria, required documents, and the application process. I am willing to provide any further information or supporting documents required.`;
  }
  if (!data.issue && !data.category) {
    return "Your application will appear here once you tell us a little about what you need. We’ll help make it clear and respectful.";
  }
  const issue = (data.issue || data.category).toLowerCase();
  const duration = data.duration ? ` This has continued for ${data.duration}.` : "";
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
  return `I wish to bring a ${issue} concern${location}${ward}${pincode} to your attention.${duration} I respectfully request that your department ${action}${ask} I would appreciate an update on the action taken.`;
}

async function processTranscript() {
  const text = transcript.value.trim();
  if (!text) {
    showToast("Tell us a little about your application first.");
    transcript.focus();
    return;
  }
  if (text.length > 1000) {
    showToast("Please keep your description under 1,000 characters.");
    return;
  }
  const button = $("#process-button");
  const buttonText = button.querySelector("span");
  button.disabled = true;
  buttonText.textContent = "Preparing your draft…";
  let extracted = extractFormData(text, state.mode);
  if (state.key) {
    try {
      extracted = mergeFormData(extracted, await extractWithAI(text, state.mode, state.key));
    } catch (error) {
      showToast(`${error.message} Using the built-in parser instead.`);
    }
  }
  state.data = mergeFormData(state.data, extracted);
  render(true);
  const question = getMissingField(state.data, state.mode);
  $("#follow-up-question").textContent = question || "Your key details are here. Check the draft, then print it or copy your letter.";
  $("#follow-up").hidden = false;
  $("#speech-status").textContent = question ? "One detail at a time — you’re doing great." : "Your draft is ready to review.";
  button.disabled = false;
  buttonText.textContent = "Update my application";
}

function setListening(listening) {
  state.isListening = listening;
  const button = $("#mic-button");
  button.classList.toggle("is-listening", listening);
  button.setAttribute("aria-label", listening ? "Stop speaking" : "Start speaking");
  $("#mic-caption").textContent = listening ? "Listening… tap to finish" : "Tap to speak";
  $("#speech-status").textContent = listening ? "Listening — speak naturally" : "Ready when you are";
}

function updateLiveDraft() {
  const text = transcript.value.trim();
  if (!text) return;
  const extracted = extractFormData(text, state.mode);
  state.data = mergeFormData(state.data, extracted);
  render(true);
  const question = getMissingField(state.data, state.mode);
  $("#follow-up-question").textContent = question || "Your key details are here. Check the draft, then print it or copy your letter.";
  $("#follow-up").hidden = false;
}

function startListening() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    showToast("Voice capture isn’t available in this browser. You can still type or paste your words.");
    return;
  }
  if (!window.isSecureContext) {
    showToast("Voice capture needs HTTPS or localhost. You can still type your details.");
    return;
  }
  const recognition = new SpeechRecognition();
  recognition.lang = $("#speech-language").value;
  recognition.interimResults = true;
  recognition.continuous = true;
  recognition.maxAlternatives = 1;
  state.recognition = recognition;
  state.manualStop = false;
  const baseText = transcript.value.trim();
  let finalText = "";
  setListening(true);
  recognition.onresult = (event) => {
    let interimText = "";
    for (let index = event.resultIndex; index < event.results.length; index += 1) {
      const spoken = event.results[index][0].transcript.trim();
      if (event.results[index].isFinal) finalText += `${spoken} `;
      else interimText += `${spoken} `;
    }
    transcript.value = [baseText, finalText, interimText].filter(Boolean).join(" ").replace(/\s+/g, " ").trim().slice(0, 1000);
    updateCharCount();
    const isFinal = event.results[event.results.length - 1].isFinal;
    $("#speech-status").textContent = isFinal
      ? "Voice captured — preparing your draft"
      : "Listening — speak naturally";
    window.clearTimeout(state.liveTimer);
    state.liveTimer = window.setTimeout(updateLiveDraft, isFinal ? 450 : 900);
  };
  recognition.onerror = (event) => {
    const messages = {
      "not-allowed": "Microphone access was blocked. Allow microphone access or type your details instead.",
      "no-speech": "We didn’t hear anything. Try again or type your details.",
      "network": "Speech recognition needs a network connection. You can still type your details.",
    };
    showToast(messages[event.error] || "Voice capture stopped. You can type your details instead.");
    if (event.error === "not-allowed" || event.error === "service-not-allowed") {
      state.manualStop = true;
      setListening(false);
    }
  };
  recognition.onend = () => {
    if (!state.manualStop && state.isListening) {
      try {
        recognition.start();
      } catch {
        setListening(false);
      }
    } else {
      setListening(false);
      updateLiveDraft();
    }
  };

  const startRecognition = () => {
    try {
      recognition.start();
    } catch (error) {
      setListening(false);
      showToast(`Could not start voice capture: ${error.message}`);
    }
  };

  if (navigator.mediaDevices?.getUserMedia) {
    navigator.mediaDevices.getUserMedia({ audio: true })
      .then((stream) => {
        stream.getTracks().forEach((track) => track.stop());
        startRecognition();
      })
      .catch((error) => {
        setListening(false);
        showToast(error.name === "NotAllowedError"
          ? "Microphone access was blocked. Allow microphone access, then tap the mic again."
          : "Could not access the microphone. Check your device settings.");
      });
  } else {
    startRecognition();
  }
}

function updateCharCount() {
  $("#char-count").textContent = `${transcript.value.length} / 1000`;
}

function resetForm() {
  state.data = {};
  transcript.value = "";
  $("#follow-up").hidden = true;
  $("#speech-status").textContent = "Ready when you are";
  $("#process-button").querySelector("span").textContent = "Build my application";
  updateCharCount();
  render();
  showToast("Your draft has been cleared.");
}

async function copyLetter() {
  const letter = getFormalLetter(state.data, state.mode);
  try {
    await navigator.clipboard.writeText(letter);
    showToast("Formal letter copied. You can paste it into your application.");
  } catch {
    const fallback = document.createElement("textarea");
    fallback.value = letter;
    fallback.setAttribute("readonly", "");
    fallback.style.position = "fixed";
    fallback.style.opacity = "0";
    document.body.append(fallback);
    fallback.select();
    const copied = document.execCommand("copy");
    fallback.remove();
    if (!copied) {
      showToast("Copy is unavailable in this browser. Try printing the application instead.");
      return;
    }
    showToast("Formal letter copied. You can paste it into your application.");
  }
}

modeButtons.forEach((button) => button.addEventListener("click", () => setMode(button.dataset.mode)));
$("#process-button").addEventListener("click", () => void processTranscript());
$("#mic-button").addEventListener("click", () => {
  if (state.isListening) {
    state.manualStop = true;
    state.recognition?.stop();
  } else {
    startListening();
  }
});
transcript.addEventListener("input", updateCharCount);
document.querySelectorAll(".example-card").forEach((button) => {
  button.addEventListener("click", () => {
    const preset = presets[button.dataset.preset];
    setMode(preset.mode);
    transcript.value = preset.text;
    updateCharCount();
    void processTranscript();
  });
});
$("#download-button").addEventListener("click", () => window.print());
$("#copy-button").addEventListener("click", () => void copyLetter());
$("#reset-button").addEventListener("click", resetForm);

const settingsDialog = $("#settings-dialog");
$("#settings-open").addEventListener("click", () => {
  $("#api-key").value = state.key;
  settingsDialog.showModal();
});
$("#api-key").addEventListener("input", (event) => {
  state.key = event.target.value.trim();
  if (state.key) sessionStorage.setItem("janvaani-openai-key", state.key);
  else sessionStorage.removeItem("janvaani-openai-key");
});
$("#toggle-key").addEventListener("click", (event) => {
  const input = $("#api-key");
  const visible = input.type === "password";
  input.type = visible ? "text" : "password";
  event.currentTarget.textContent = visible ? "Hide" : "Show";
  event.currentTarget.setAttribute("aria-label", visible ? "Hide API key" : "Show API key");
});
$("#clear-key").addEventListener("click", () => {
  state.key = "";
  $("#api-key").value = "";
  sessionStorage.removeItem("janvaani-openai-key");
  showToast("Your API key has been cleared from this tab.");
});

render();
