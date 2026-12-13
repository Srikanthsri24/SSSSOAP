const REGISTRATION = {
  spreadsheet: "1kk6G6fm6-mIaYcBczKWeCpfN6dohrm9gyIsyKpVPEHY",
  tab: "Form Responses 1",
  coordinators: {
    "scg.youth.ap@ssssoindia.org": "SCG_ACCESS_KEY_SHA256",
    "scl.youth.ap@ssssoindia.org": "SCL_ACCESS_KEY_SHA256",
  },
  fields: ["submittedAt", "fullName", "gender", "age", "mobile", "email", "saiConnectId", "district",
    "samithi", "role", "skill", "arrivalDate", "arrivalTime", "departureDate", "departureTime",
    "accommodation", "accommodationType", "visited", "id"],
  expectedHeaders: ["Timestamp", "Full Name", "Gender", "Age (2 digits)", "Mobile Number (Exact 10 digits)",
    "Email ID", "Sai Connect ID (Optional)", "Sathya Sai District", "Samithi / Bhajan Mandali",
    "Role in SSSSO", "Skill Set (Select One)", "Arrival Date to Parthi", "Arrival Time (24-Hr HH:MM, IST)",
    "Departure Date from Parthi", "Departure Time (24-Hr HH:MM, IST)", "Accommodation Required",
    "Type of Accommodation", "Have you ever visited Prashanthi Nilayam?", "Registration ID"],
  districts: ["ANAKAPALLI", "ANANTHAPUR", "ANNAMAYYA", "BAPATLA", "CHITTOR", "EAST GODAVARI", "ELURU",
    "GUNTUR", "KADAPA", "KAKINADA", "KONASEEMA", "KRISHNA", "KURNOOL", "MARKAPURAM", "NANDYAL",
    "NELLORE", "NTR", "PADERU", "PALNADU", "PARVATHIPURAM MANYAM", "PRAKASAM", "SRI SATHYA SAI",
    "SRIKAKULAM", "TIRUPATI", "VISAKHAPATNAM", "VIZIANAGARAM", "WEST GODAVARI"],
};

function doGet() {
  return json_(200, { service: "Parthi Yatra registration" });
}

function doPost(event) {
  try {
    const text = event && event.postData && event.postData.contents;
    if (!text || text.length > 10000) return json_(400, { error: "Invalid request." });
    let input;
    try { input = JSON.parse(text); } catch (_) { return json_(400, { error: "Invalid request." }); }
    if (!input || typeof input !== "object") return json_(400, { error: "Invalid request." });

    if (input.action === "register") return register_(input);
    if (input.action === "login") return login_(input);
    if (!["dashboard", "logout"].includes(input.action)) return json_(404, { error: "Unknown request." });

    const cache = CacheService.getScriptCache();
    const sessionKey = typeof input.session === "string" && /^[a-f0-9]{64}$/.test(input.session)
      ? "session:" + input.session : "";
    const email = sessionKey && cache.get(sessionKey);
    if (!email) return json_(401, { error: "Please sign in." });
    if (input.action === "logout") {
      cache.remove(sessionKey);
      return json_(200, {});
    }
    return json_(200, { email, records: records_() });
  } catch (error) {
    console.error(error.message);
    return json_(503, { error: "The service is temporarily unavailable. Please try again." });
  }
}

function json_(status, payload) {
  return ContentService.createTextOutput(JSON.stringify({ status, ...payload }))
    .setMimeType(ContentService.MimeType.JSON);
}

function locked_(callback) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try { return callback(); }
  finally { lock.releaseLock(); }
}

function rateWithinLimit_(bucket, limit, period) {
  const window = Math.floor(Date.now() / (period * 1000));
  const key = bucket + ":" + window;
  const cache = CacheService.getScriptCache();
  const count = Number(cache.get(key) || "0");
  if (count >= limit) return false;
  cache.put(key, String(count + 1), period);
  return true;
}

function sha256_(value) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value, Utilities.Charset.UTF_8)
    .map((byte) => ((byte + 256) % 256).toString(16).padStart(2, "0")).join("");
}

function equalHash_(a, b) {
  if (typeof b !== "string" || !/^[a-f0-9]{64}$/.test(b)) return false;
  let diff = 0;
  for (let index = 0; index < 64; index++) diff |= a.charCodeAt(index) ^ b.charCodeAt(index);
  return diff === 0;
}

function login_(input) {
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const prop = Object.prototype.hasOwnProperty.call(REGISTRATION.coordinators, email) ? REGISTRATION.coordinators[email] : "";
  const password = typeof input.password === "string" ? input.password : "";
  if (!prop || !/^[a-f0-9]{64}$/.test(password)) return json_(401, { error: "Email or access key is incorrect." });
  if (!locked_(() => rateWithinLimit_("login:" + prop, 12, 60))) {
    return json_(429, { error: "Too many attempts. Try again in a minute." });
  }
  const expected = PropertiesService.getScriptProperties().getProperty(prop);
  if (!equalHash_(sha256_(password), expected)) return json_(401, { error: "Email or access key is incorrect." });
  const session = sha256_(Utilities.getUuid() + Utilities.getUuid());
  CacheService.getScriptCache().put("session:" + session, email, 14400);
  return json_(200, { session });
}

function sheet_() {
  const sheet = SpreadsheetApp.openById(REGISTRATION.spreadsheet).getSheetByName(REGISTRATION.tab);
  if (!sheet) throw new Error("Response tab is unavailable.");
  const existing = sheet.getRange(1, 1, 1, 19).getDisplayValues()[0];
  if (REGISTRATION.expectedHeaders.slice(0, 18).some((header, index) => header !== existing[index]
        && !(index === 4 && existing[index] === "Mobile Number (WhatsApp)")
        && !(index === 7 && existing[index] === "District"))
      || (existing[18] && existing[18] !== "Registration ID")) {
    throw new Error("Response headers do not match the registration schema.");
  }
  return sheet;
}

function validDate_(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function register_(input) {
  const requestId = typeof input.id === "string" && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(input.id)
    ? input.id : "";
  const entry = {};
  REGISTRATION.fields.slice(1, 18).forEach((key) => {
    entry[key] = typeof input[key] === "string" ? input[key].trim() : "";
  });
  if (entry.district === "MARKAPURAMM") entry.district = "MARKAPURAM";
  const otherSkill = typeof input.otherSkill === "string" ? input.otherSkill.trim() : "";
  const validTime = (value) => /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(value);
  const oneOf = (key, options) => options.indexOf(entry[key]) !== -1;
  const valid = {
    fullName: entry.fullName.length >= 2 && entry.fullName.length <= 120,
    gender: oneOf("gender", ["Male", "Female"]),
    age: /^[1-9][0-9]$/.test(entry.age),
    mobile: /^[0-9]{10}$/.test(entry.mobile),
    email: entry.email.length <= 254 && /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(entry.email),
    saiConnectId: entry.saiConnectId.length <= 80,
    district: oneOf("district", REGISTRATION.districts),
    samithi: entry.samithi.length > 0 && entry.samithi.length <= 200,
    role: oneOf("role", ["DYC", "JDYC", "Samithi Youth Co-ordinator", "Active Youth"]),
    skill: oneOf("skill", ["Tech Support", "Vedam", "Bhajan", "Singing", "Drama", "Others", "None"]),
    otherSkill: entry.skill !== "Others" || (otherSkill.length > 0 && otherSkill.length <= 120),
    arrivalDate: validDate_(entry.arrivalDate),
    arrivalTime: validTime(entry.arrivalTime),
    departureDate: validDate_(entry.departureDate) && entry.departureDate + entry.departureTime >= entry.arrivalDate + entry.arrivalTime,
    departureTime: validTime(entry.departureTime),
    accommodation: oneOf("accommodation", ["Yes", "No"]),
    accommodationType: entry.accommodation === "No" ? entry.accommodationType === "None" :
      oneOf("accommodationType", ["Dormitory with Bunker Bed", "Normal Shared Room", "Non Luxury Shared Room", "Luxury Shared Room"]),
    visited: oneOf("visited", ["This is my first visit", "Once", "More than once"]),
  };
  const fields = {};
  Object.keys(valid).filter((key) => !valid[key]).forEach((key) => { fields[key] = ["Check this value."]; });
  if (!requestId || Object.keys(fields).length) return json_(400, { error: "Please check the registration details.", fields });
  const result = locked_(() => {
    const sheet = sheet_();
    const last = sheet.getLastRow();
    if (last > 1) {
      const previous = sheet.getRange(2, 20, last - 1, 1).createTextFinder(requestId).matchEntireCell(true).findNext()
        || sheet.getRange(2, 19, last - 1, 1).createTextFinder("APY-" + requestId).matchEntireCell(true).findNext();
      if (previous) {
        const [id, , confirmationEmail] = sheet.getRange(previous.getRow(), 19, 1, 3).getDisplayValues()[0];
        return { status: 200, id, confirmationEmail: confirmationEmail || "unavailable" };
      }
    }
    if (!rateWithinLimit_("register", 80, 60)) return { status: 429, error: "Please retry in a minute." };
    const header = sheet.getRange("S1:U1");
    const expected = ["Registration ID", "Submission Key", "Confirmation Email"];
    const existing = header.getDisplayValues()[0];
    if (existing.some((value, index) => value && value !== expected[index])) {
      throw new Error("Registration metadata columns are already in use.");
    }
    if (existing.some((value) => !value)) header.setValues([expected]);
    const props = PropertiesService.getScriptProperties();
    const sequenceKey = "AP_27_NEXT_ID";
    let counter = Number(props.getProperty(sequenceKey));
    if (!Number.isSafeInteger(counter) || counter < 1) {
      counter = 1;
      if (last > 1) {
        sheet.getRange(2, 19, last - 1, 1).getDisplayValues().forEach(([value]) => {
          const match = value.match(/^AP_27_(\d+)$/);
          if (match) counter = Math.max(counter, Number(match[1]) + 1);
        });
      }
    }
    const id = "AP_27_" + String(counter).padStart(2, "0");
    props.setProperty(sequenceKey, String(counter + 1));
    const row = last + 1;
    if (row > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), 50);
    const literal = (value) => /^[\s\uFEFF]*[=+\-@]/.test(value) ? "'" + value : value;
    const dateValue = (value) => new Date(value + "T00:00:00Z");
    sheet.getRange(row, 5).setNumberFormat("@");
    sheet.getRange(row, 7).setNumberFormat("@");
    sheet.getRange(row, 12).setNumberFormat("yyyy-mm-dd");
    sheet.getRange(row, 14).setNumberFormat("yyyy-mm-dd");
    sheet.getRange(row, 1, 1, 21).setValues([[
      new Date(), literal(entry.fullName), entry.gender, entry.age, "'" + entry.mobile, literal(entry.email),
      entry.saiConnectId ? "'" + entry.saiConnectId : "", entry.district, literal(entry.samithi), entry.role,
      entry.skill === "Others" ? "Others: " + otherSkill : entry.skill,
      dateValue(entry.arrivalDate), entry.arrivalTime, dateValue(entry.departureDate), entry.departureTime,
      entry.accommodation, entry.accommodationType, entry.visited, id, requestId, "pending",
    ]]);
    SpreadsheetApp.flush();
    return { status: 201, id, row };
  });
  if (result.status === 201) {
    result.confirmationEmail = sendRegistrationConfirmation_(entry.email, result.id);
    try {
      sheet_().getRange(result.row, 21).setValue(result.confirmationEmail);
    } catch (error) {
      console.error("Could not record confirmation email status.");
    }
  }
  return json_(result.status, { id: result.id, error: result.error, confirmationEmail: result.confirmationEmail });
}

function sendRegistrationConfirmation_(recipient, id) {
  try {
    if (MailApp.getRemainingDailyQuota() < 1) return "unavailable";
    MailApp.sendEmail({
      to: recipient,
      name: "SSSSO Andhra Pradesh",
      subject: "AP Youth Parthi Yatra 2027 registration confirmation",
      body: "Sai Ram! Your registration for AP Youth Parthi Yatra 2027 is confirmed.\n\nRegistration ID: " + id
        + "\n\nPlease keep this ID for your records.\nhttps://apsssso.org/register/",
    });
    return "sent";
  } catch (_) {
    console.error("Registration confirmation email could not be sent.");
    return "unavailable";
  }
}

function checkRegistrationEmailPermission() {
  console.log("Remaining email recipient quota: " + MailApp.getRemainingDailyQuota());
}

function records_() {
  const sheet = sheet_();
  const count = sheet.getLastRow() - 1;
  if (count < 1) return [];
  const range = sheet.getRange(2, 1, count, 19);
  const raw = range.getValues();
  return range.getDisplayValues().flatMap((row, index) => {
    if (!row[1]) return [];
    const record = Object.fromEntries(REGISTRATION.fields.map((key, col) => [key, row[col]]));
    if (record.district === "MARKAPURAMM") record.district = "MARKAPURAM";
    record.id = record.id || "FORM-" + (index + 2);
    if (raw[index][0] instanceof Date) record.submittedAt = Utilities.formatDate(raw[index][0], "Asia/Kolkata", "yyyy-MM-dd HH:mm");
    if (raw[index][11] instanceof Date) record.arrivalDate = Utilities.formatDate(raw[index][11], "Asia/Kolkata", "yyyy-MM-dd");
    if (raw[index][13] instanceof Date) record.departureDate = Utilities.formatDate(raw[index][13], "Asia/Kolkata", "yyyy-MM-dd");
    return [record];
  });
}
