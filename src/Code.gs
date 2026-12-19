/**
 * Automated IT Helpdesk & Ticket Management System
 * Google Apps Script | Google Forms | Google Sheets
 * Configure ALERT_EMAIL and optional SLACK_WEBHOOK_URL in Script Properties.
 * Run setupHelpdesk(), review access, then enable form responses manually.
 * Keep the operational spreadsheet private.
 */

const CONFIG = {
  FORM_TITLE: "IT Helpdesk Request Form",
  SHEET_TITLE: "IT Helpdesk & Weekly Ops MIS",
  TIMEZONE: "Asia/Kolkata",
  P1_SLA: 4,
  P3_SLA: 24
};

const HEADERS = [
  "Ticket_ID",
  "Submission_Time",
  "Employee_Name",
  "Employee_Email",
  "Department",
  "Work_Location",
  "Asset_ID",
  "Issue_Category",
  "Issue_Description",
  "Business_Impact",
  "Priority",
  "Status",
  "Vendor",
  "Resolved_At",
  "Resolution_Hours",
  "SLA_Target_Hours",
  "SLA_Status",
  "Notification_Status",
  "Source_Key"
];


// ==================================================
// 1. MAIN SETUP
// ==================================================

function setupHelpdesk() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    const props = PropertiesService.getScriptProperties();

    // Configure ALERT_EMAIL in Project Settings > Script Properties.
    const alertEmail = props.getProperty("ALERT_EMAIL");
    if (alertEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(alertEmail)) {
      throw new Error("Enter a valid ALERT_EMAIL in Script Properties.");
    }

    // Reuse existing spreadsheet on subsequent runs.
    let ss;
    const spreadsheetId = props.getProperty("SPREADSHEET_ID");

    if (spreadsheetId) {
      ss = SpreadsheetApp.openById(spreadsheetId);
    } else {
      ss = SpreadsheetApp.create(CONFIG.SHEET_TITLE);
      props.setProperty("SPREADSHEET_ID", ss.getId());
    }

    ss.setSpreadsheetTimeZone(CONFIG.TIMEZONE);

    // Reuse existing form on subsequent runs.
    let form;
    const formId = props.getProperty("FORM_ID");

    if (formId) {
      form = FormApp.openById(formId);
    } else {
      form = FormApp.create(CONFIG.FORM_TITLE);
      props.setProperty("FORM_ID", form.getId());
    }

    // Build questions only when form is empty.
    if (form.getItems().length === 0) {
      configureForm_(form);
    } else {
      validateForm_(form);
    }

    // Connect the form only when necessary.
    let currentDestinationId = null;
    try {
      currentDestinationId = form.getDestinationId();
    } catch (error) {
      if (!String(error.message).includes("no response destination")) {
        throw error;
      }
      Logger.log("Form has no existing response destination.");
    }

    if (currentDestinationId !== ss.getId()) {
      form.setDestination(FormApp.DestinationType.SPREADSHEET, ss.getId());
      Logger.log("Form connected to spreadsheet successfully.");
    } else {
      Logger.log("Form already connected. No changes required.");
    }

    // Publish on Google Forms versions supporting publishing.
    if (typeof form.setPublished === "function") {
      form.setPublished(true);
    }

    // Enable responses manually after reviewing access and alert settings.
    form.setAcceptingResponses(false);

    const register = getOrCreateSheet_(
      ss, "Ticket_Register"
    );

    configureRegister_(register);

    const synthetic = getOrCreateSheet_(
      ss, "Synthetic_Test_Data"
    );

    configureRegister_(synthetic);
    createSyntheticData_(synthetic);

    configureMIS_(
      getOrCreateSheet_(ss, "Weekly_MIS"),
      "Ticket_Register",
      false
    );

    configureMIS_(
      getOrCreateSheet_(ss, "Synthetic_MIS"),
      "Synthetic_Test_Data",
      true
    );

    configureInfo_(
      getOrCreateSheet_(ss, "Setup_Info"),
      form,
      ss,
      props
    );

    // Remove only the unused default worksheet.
    const defaultSheet = ss.getSheetByName("Sheet1");

    if (
      defaultSheet &&
      defaultSheet.getLastRow() === 0 &&
      ss.getSheets().length > 1
    ) {
      ss.deleteSheet(defaultSheet);
    }

    // Preserve existing ticket sequence.
    if (!props.getProperty("TICKET_COUNTER")) {
      props.setProperty("TICKET_COUNTER", "0");
    }

    installTrigger_(ss);

    SpreadsheetApp.flush();

    Logger.log("SETUP COMPLETED");
    Logger.log("Form URL: " + form.getPublishedUrl());
    Logger.log("Form Edit URL: " + form.getEditUrl());
    Logger.log("Spreadsheet URL: " + ss.getUrl());

    Logger.log(
      "Email configured: " +
      (props.getProperty("ALERT_EMAIL") ? "YES" : "NO")
    );

    Logger.log(
      "Slack configured: " +
      (props.getProperty("SLACK_WEBHOOK_URL") ? "YES" : "NO")
    );

  } finally {
    lock.releaseLock();
  }
}


// ==================================================
// 2. GOOGLE FORM CONFIGURATION
// ==================================================

function configureForm_(form) {
  form.setDescription(
    "Report hardware, software, network, security " +
    "and access-related IT issues. Do not include " +
    "passwords, API keys or confidential information. " +
    "For immediate safety hazards, contact IT directly."
  );

  form.setCollectEmail(false);
  form.setLimitOneResponsePerUser(false);
  form.setAllowResponseEdits(false);
  form.setPublishingSummary(false);

  form.setConfirmationMessage(
    "Your IT support request has been submitted. " +
    "The IT team will review and prioritize your issue. " +
    "For immediate safety hazards or security incidents, " +
    "contact IT directly."
  );

  form.addTextItem()
    .setTitle("Employee Name")
    .setRequired(true);

  const emailValidation = FormApp.createTextValidation()
    .requireTextIsEmail()
    .setHelpText("Enter a valid email address.")
    .build();

  form.addTextItem()
    .setTitle("Employee Email")
    .setValidation(emailValidation)
    .setRequired(true);

  form.addListItem()
    .setTitle("Department")
    .setChoiceValues([
      "Engineering", "QA", "Design", "HR",
      "Finance", "Operations", "IT",
      "Leadership", "Other"
    ])
    .setRequired(true);

  form.addListItem()
    .setTitle("Work Location")
    .setChoiceValues(["Hyderabad", "Remote"])
    .setRequired(true);

  form.addTextItem()
    .setTitle("Asset ID")
    .setHelpText("Example: HW-001, if applicable.")
    .setRequired(false);

  form.addListItem()
    .setTitle("Issue Category")
    .setChoiceValues([
      "Hardware",
      "Network / Wi-Fi",
      "Software / License",
      "Account / Access",
      "VPN",
      "Security",
      "Other"
    ])
    .setRequired(true);

  form.addParagraphTextItem()
    .setTitle("Issue Description")
    .setHelpText(
      "Describe the issue, affected device, error " +
      "message and business impact."
    )
    .setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle("Business Impact")
    .setChoiceValues([
      "Safety hazard / Security incident",
      "Multiple employees unable to work",
      "Individual employee unable to work",
      "Work partially affected",
      "Routine request / No work blocked"
    ])
    .setRequired(true);
}

function validateForm_(form) {
  const expected = [
    "Employee Name",
    "Employee Email",
    "Department",
    "Work Location",
    "Asset ID",
    "Issue Category",
    "Issue Description",
    "Business Impact"
  ];

  const actual = form.getItems().map(
    item => item.getTitle()
  );

  if (JSON.stringify(expected) !== JSON.stringify(actual)) {
    throw new Error(
      "Existing form has unexpected or incomplete questions. " +
      "Review the form before rerunning setup."
    );
  }
}


// ==================================================
// 3. SPREADSHEET CONFIGURATION
// ==================================================

function getOrCreateSheet_(ss, name) {
  return ss.getSheetByName(name) || ss.insertSheet(name);
}

function configureRegister_(sheet) {
  const existing = sheet.getRange(
    1, 1, 1, HEADERS.length
  ).getValues()[0];

  if (
    existing.some(v => v !== "") &&
    JSON.stringify(existing) !== JSON.stringify(HEADERS)
  ) {
    throw new Error(
      "Unexpected column headings in " + sheet.getName()
    );
  }

  sheet.getRange(1, 1, 1, HEADERS.length)
    .setValues([HEADERS])
    .setBackground("#17365D")
    .setFontColor("#FFFFFF")
    .setFontWeight("bold")
    .setWrap(true);

  sheet.setFrozenRows(1);
  sheet.setRowHeight(1, 42);
  sheet.setColumnWidths(1, HEADERS.length, 145);

  sheet.setColumnWidth(2, 165);
  sheet.setColumnWidth(4, 220);
  sheet.setColumnWidth(9, 340);
  sheet.setColumnWidth(10, 240);
  sheet.setColumnWidth(18, 230);

  const rows = sheet.getMaxRows() - 1;

  sheet.getRange(2, 2, rows, 1)
    .setNumberFormat("dd-mmm-yyyy hh:mm");

  sheet.getRange(2, 14, rows, 1)
    .setNumberFormat("dd-mmm-yyyy hh:mm");

  sheet.getRange(2, 15, rows, 2)
    .setNumberFormat("0.00");

  sheet.getRange(2, 9, rows, 2).setWrap(true);

  const statusRule = SpreadsheetApp.newDataValidation()
    .requireValueInList([
      "Open",
      "In Progress",
      "Resolved"
    ], true)
    .setAllowInvalid(false)
    .build();

  sheet.getRange(2, 12, rows, 1)
    .setDataValidation(statusRule);

  const priorityRule = SpreadsheetApp.newDataValidation()
    .requireValueInList([
      "P1 Critical",
      "P3 Routine"
    ], true)
    .setAllowInvalid(false)
    .build();

  sheet.getRange(2, 11, rows, 1)
    .setDataValidation(priorityRule);

  const rules = [
    SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo("P1 Critical")
      .setBackground("#FCE8E6")
      .setFontColor("#B91C1C")
      .setRanges([sheet.getRange("K2:K")])
      .build(),

    SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo("P3 Routine")
      .setBackground("#E6F4EA")
      .setRanges([sheet.getRange("K2:K")])
      .build(),

    SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo("Breached")
      .setBackground("#FCE8E6")
      .setRanges([sheet.getRange("Q2:Q")])
      .build(),

    SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo("Met")
      .setBackground("#E6F4EA")
      .setRanges([sheet.getRange("Q2:Q")])
      .build()
  ];

  sheet.setConditionalFormatRules(rules);

  // Internal deduplication key.
  sheet.hideColumns(19);
}


// ==================================================
// 4. INSTALL TRIGGER WITHOUT DUPLICATES
// ==================================================

function installTrigger_(ss) {
  const triggers = ScriptApp.getProjectTriggers();

  const matching = triggers.filter(t =>
    t.getHandlerFunction() === "onFormSubmit" &&
    t.getEventType() === ScriptApp.EventType.ON_FORM_SUBMIT &&
    t.getTriggerSourceId() === ss.getId()
  );

  if (matching.length === 0) {
    ScriptApp.newTrigger("onFormSubmit")
      .forSpreadsheet(ss)
      .onFormSubmit()
      .create();
  }

  // Retain only one matching trigger.
  matching.slice(1).forEach(t =>
    ScriptApp.deleteTrigger(t)
  );
}


// ==================================================
// 5. FORM SUBMISSION HANDLER
// ==================================================

function onFormSubmit(e) {
  if (!e || !e.range || !e.namedValues) {
    throw new Error(
      "Submit the Google Form instead of running " +
      "onFormSubmit manually."
    );
  }

  const props = PropertiesService.getScriptProperties();
  const ss = e.range.getSheet().getParent();

  if (ss.getId() !== props.getProperty("SPREADSHEET_ID")) {
    throw new Error("Unexpected source spreadsheet.");
  }

  const register = ss.getSheetByName("Ticket_Register");

  if (!register) {
    throw new Error("Ticket_Register not found.");
  }

  const sourceKey = [
    e.range.getSheet().getSheetId(),
    e.range.getRow()
  ].join(":");

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);

  let ticket;
  let targetRow;

  try {
    // Prevent duplicate processing of the same response.
    const lastRow = register.getLastRow();

    if (lastRow > 1) {
      const existing = register
        .getRange(2, 19, lastRow - 1, 1)
        .createTextFinder(sourceKey)
        .matchEntireCell(true)
        .findNext();

      if (existing) {
        Logger.log("Duplicate event ignored.");
        return;
      }
    }

    const values = e.namedValues;

    const read = key => {
      const value = values[key];

      return Array.isArray(value)
        ? String(value[0] || "").trim()
        : String(value || "").trim();
    };

    const name = read("Employee Name") || "Unknown";
    const email = read("Employee Email");
    const department = read("Department") || "Other";
    const location = read("Work Location") || "Unknown";
    const asset = read("Asset ID") || "Not provided";
    const category = read("Issue Category") || "Other";

    const description =
      read("Issue Description") || "Not provided";

    const impact =
      read("Business Impact") || "Needs review";

    const priority = classifyPriority_(
      category, description, impact
    );

    const id = nextTicketId_(register, props);

    const submittedAt = e.range.getSheet()
      .getRange(e.range.getRow(), 1)
      .getValue();

    const timestamp = submittedAt instanceof Date
      ? submittedAt
      : new Date();

    ticket = {
      id: id,
      category: category,
      description: description,
      location: location,
      impact: impact,
      priority: priority,
      sla: priority === "P1 Critical"
        ? CONFIG.P1_SLA
        : CONFIG.P3_SLA
    };

    targetRow = register.getLastRow() + 1;

    if (targetRow > register.getMaxRows()) {
      register.insertRowsAfter(
        register.getMaxRows(), 100
      );
    }

    register.getRange(targetRow, 1, 1, 19)
      .setValues([[
        id,
        timestamp,
        safeCell_(name),
        safeCell_(email),
        safeCell_(department),
        safeCell_(location),
        safeCell_(asset),
        safeCell_(category),
        safeCell_(description),
        safeCell_(impact),
        priority,
        "Open",
        "Unknown",
        "",
        "",
        "",
        "",
        priority === "P1 Critical"
          ? "Pending"
          : "Not required",
        sourceKey
      ]]);

    applyTicketFormulas_(register, targetRow);

    SpreadsheetApp.flush();

  } finally {
    lock.releaseLock();
  }

  // Notification delivery occurs outside the lock.
  // Ticket remains saved if notification delivery fails.
  if (ticket.priority === "P1 Critical") {
    let result;

    try {
      result = sendCriticalAlert_(ticket);
    } catch (error) {
      result = "Notification failed — review required";
    }

    register.getRange(targetRow, 18).setValue(result);
  }

  Logger.log(
    ticket.id + " created: " + ticket.priority
  );
}


// ==================================================
// 6. UNIQUE TICKET ID GENERATION
// ==================================================

function nextTicketId_(register, props) {
  let counter = Number(
    props.getProperty("TICKET_COUNTER") || "0"
  );

  if (!Number.isSafeInteger(counter) || counter < 0) {
    counter = 0;
  }

  // Reconcile counter against existing ticket IDs.
  const lastRow = register.getLastRow();

  if (lastRow > 1) {
    const ids = register
      .getRange(2, 1, lastRow - 1, 1)
      .getValues();

    ids.forEach(row => {
      const match = String(row[0]).match(
        /^IT-(\d+)$/
      );

      if (match) {
        counter = Math.max(
          counter, Number(match[1])
        );
      }
    });
  }

  counter++;

  props.setProperty(
    "TICKET_COUNTER", String(counter)
  );

  return "IT-" +
    String(counter).padStart(3, "0");
}


// ==================================================
// 7. AUTOMATIC PRIORITY CLASSIFICATION
// ==================================================

function classifyPriority_(category, description, impact) {
  const text = String(description || "").toLowerCase();
  const cat = String(category || "").toLowerCase();
  const businessImpact = String(impact || "").toLowerCase();

  const criticalImpact =
    businessImpact.includes("safety hazard") ||
    businessImpact.includes("security incident") ||
    businessImpact.includes("multiple employees");

  const criticalKeywords =
    /swell|swollen|bulging|smoke|sparks|ransomware|malware|data breach|phishing|compromised|electrical fire|production down|office-wide outage/i;

  const criticalNetwork =
    /(wi[\s-]?fi|internet|network).{0,30}(down|outage).{0,40}(bay|office|team|floor)/i;

  if (
    criticalImpact ||
    cat === "security" ||
    criticalKeywords.test(text) ||
    criticalNetwork.test(text)
  ) {
    return "P1 Critical";
  }

  return "P3 Routine";
}


// ==================================================
// 8. RESOLUTION AND SLA FORMULAS
// ==================================================

function applyTicketFormulas_(sheet, row) {
  // O: Resolution_Hours
  sheet.getRange(row, 15).setFormula(
    `=IF(A${row}="","",` +
    `IF(AND(L${row}="Resolved",` +
    `ISNUMBER(B${row}),ISNUMBER(N${row}),` +
    `N${row}>=B${row}),` +
    `(N${row}-B${row})*24,""))`
  );

  // P: SLA_Target_Hours
  sheet.getRange(row, 16).setFormula(
    `=IF(A${row}="","",` +
    `IF(K${row}="P1 Critical",${CONFIG.P1_SLA},` +
    `IF(K${row}="P3 Routine",${CONFIG.P3_SLA},"")))`
  );

  // Q: SLA_Status
  sheet.getRange(row, 17).setFormula(
    `=IF(A${row}="","",` +
    `IF(OR(NOT(ISNUMBER(B${row})),` +
    `NOT(ISNUMBER(P${row}))),"Needs review",` +
    `IF(L${row}="Resolved",` +
    `IF(NOT(ISNUMBER(O${row})),"Missing/invalid duration",` +
    `IF(O${row}<=P${row},"Met","Breached")),` +
    `IF((NOW()-B${row})*24>P${row},` +
    `"Open - Overdue","Pending"))))`
  );
}


// ==================================================
// 9. EMAIL AND OPTIONAL SLACK NOTIFICATIONS
// ==================================================

function sendCriticalAlert_(ticket) {
  const props = PropertiesService.getScriptProperties();

  const email = props.getProperty("ALERT_EMAIL");
  const webhook = props.getProperty("SLACK_WEBHOOK_URL");

  const subject =
    "[P1 CRITICAL] IT Helpdesk - " + ticket.id;

  const message = [
    "CRITICAL IT INCIDENT",
    "",
    "Ticket ID: " + ticket.id,
    "Priority: P1 Critical",
    "Category: " + ticket.category,
    "Location: " + ticket.location,
    "Business Impact: " + ticket.impact,
    "Resolution SLA: " + ticket.sla + " hours",
    "",
    "Action: Review the ticket register immediately."
  ].join("\n");

  const results = [];

  // Send email when configured.
  if (email) {
    try {
      if (MailApp.getRemainingDailyQuota() < 1) {
        throw new Error("Email quota exhausted.");
      }

      MailApp.sendEmail({
        to: email,
        subject: subject,
        body: message
      });

      results.push("Email sent");

    } catch (error) {
      results.push("Email failed");
      Logger.log("Email notification failed.");
    }

  } else {
    results.push("Email not configured");
  }

  // Optional Slack integration.
  if (webhook) {
    try {
      if (!/^https:\/\/hooks\.slack\.com\/services\//.test(
        webhook
      )) {
        throw new Error("Invalid Slack webhook format.");
      }

      const payload = {
        text: "P1 Critical — " + ticket.id,
        blocks: [
          {
            type: "header",
            text: {
              type: "plain_text",
              text: "Critical IT Incident"
            }
          },
          {
            type: "section",
            text: {
              type: "plain_text",
              text: message.substring(0, 2800)
            }
          }
        ]
      };

      const response = UrlFetchApp.fetch(webhook, {
        method: "post",
        contentType: "application/json",
        payload: JSON.stringify(payload),
        muteHttpExceptions: true,
        followRedirects: false
      });

      const code = response.getResponseCode();

      if (code >= 200 && code < 300) {
        results.push("Slack sent");
      } else {
        results.push("Slack failed (HTTP " + code + ")");
      }

    } catch (error) {
      results.push("Slack failed");
      Logger.log("Slack notification failed.");
    }

  } else {
    results.push("Slack not configured");
  }

  return results.join(" | ");
}


// Prevent formula injection from employee text.
function safeCell_(value) {
  const text = String(value || "");

  return /^[=+\-@]/.test(text)
    ? "'" + text
    : text;
}


// ==================================================
// 10. SYNTHETIC WEEKLY TEST DATA
// ==================================================

function createSyntheticData_(sheet) {
  // Do not overwrite existing sample data on rerun.
  if (sheet.getLastRow() > 1) {
    return;
  }

  const samples = [
    ["Arjun Rao", "Engineering", "Hardware",
      "battery swelling!! trackpad lifting",
      "Dell", "P1 Critical", "Resolved", 2],

    ["Sneha Reddy", "QA", "Network / Wi-Fi",
      "wifi down bay2 12 ppl affected",
      "ACT Fibernet", "P1 Critical", "Resolved", 3],

    ["Ananya Das", "Design", "Software / License",
      "need figma pro pls",
      "Figma", "P3 Routine", "Resolved", 6],

    ["Aditya Kumar", "Engineering", "VPN",
      "vpn dns error not connecting",
      "Unknown", "P3 Routine", "Resolved", 8],

    ["Karan Mehta", "Engineering", "Hardware",
      "battery draining v fast again",
      "DELL", "P3 Routine", "Resolved", 26],

    ["Vikram Singh", "QA", "Network / Wi-Fi",
      "WiFi Bay 2 DOWN again",
      "ACT", "P1 Critical", "Resolved", 5],

    ["Rahul Sharma", "Engineering", "Hardware",
      "laptop batt. swollen",
      "dell", "P1 Critical", "Resolved", 3],

    ["Kavya Menon", "QA", "Hardware",
      "charger not working",
      "Dell", "P3 Routine", "Open", null],

    ["Pooja Shah", "Leadership", "Software / License",
      "zoom license issue",
      "Zoom", "P3 Routine", "Resolved", 4],

    ["Varun Rao", "Engineering", "VPN",
      "vpn still not working",
      "", "P3 Routine", "In Progress", null],

    ["Rohan Gupta", "QA", "Hardware",
      "mouse stopped working",
      "Logitech", "P3 Routine", "Resolved", 2],

    ["Divya Iyer", "Engineering", "Network / Wi-Fi",
      "wifi slow bay 2",
      "ACT Fibernet", "P3 Routine", "Resolved", null]
  ];

  // Fixed historical sample week, separate from live data.
  const base = new Date("2026-12-07T09:00:00+05:30");

  const rows = samples.map((s, i) => {
    const submitted = new Date(
      base.getTime() + i * 6 * 3600000
    );

    const resolved = s[7] === null
      ? ""
      : new Date(
          submitted.getTime() + s[7] * 3600000
        );

    return [
      "TEST-IT-" + String(i + 1).padStart(3, "0"),
      submitted,
      s[0],
      "employee" + (i + 1) + "@example.com",
      s[1],
      i % 3 === 0 ? "Remote" : "Hyderabad",
      "",
      s[2],
      s[3],
      s[5] === "P1 Critical"
        ? "Critical impact"
        : "Routine / individual impact",
      s[5],
      s[6],
      s[4],
      resolved,
      "",
      "",
      "",
      "Synthetic — no notification sent",
      "SAMPLE-" + (i + 1)
    ];
  });

  sheet.getRange(2, 1, rows.length, 19)
    .setValues(rows);

  rows.forEach((row, i) =>
    applyTicketFormulas_(sheet, i + 2)
  );
}


// ==================================================
// 11. WEEKLY MIS DASHBOARD
// ==================================================

function configureMIS_(sheet, source, synthetic) {
  const ref = "'" + source + "'!";

  sheet.getRange("A1:D1")
    .merge()
    .setValue(
      synthetic
        ? "SYNTHETIC IT HEALTH DASHBOARD"
        : "WEEKLY IT MIS"
    )
    .setBackground("#17365D")
    .setFontColor("#FFFFFF")
    .setFontWeight("bold")
    .setFontSize(15);

  sheet.getRange("A2").setValue("Reporting Start");
  sheet.getRange("A3").setValue("Reporting End");

  // Preserve reporting dates if already configured.
  if (!sheet.getRange("B2").getValue()) {
    if (synthetic) {
      sheet.getRange("B2").setValue(
        new Date("2026-12-07T00:00:00+05:30")
      );
      sheet.getRange("B3").setValue(
        new Date("2026-12-11T00:00:00+05:30")
      );
    } else {
      sheet.getRange("B2").setFormula(
        "=TODAY()-WEEKDAY(TODAY(),2)+1"
      );
      sheet.getRange("B3").setFormula("=B2+6");
    }
  }

  sheet.getRange("B2:B3").setNumberFormat("dd-mmm-yyyy");

  const dateCriteria =
    `${ref}B2:B,">="&$B$2,` +
    `${ref}B2:B,"<"&($B$3+1)`;

  const count = extra =>
    `=COUNTIFS(${dateCriteria}${extra || ""})`;

  const metrics = [
    ["Total Tickets", count("")],

    ["P1 Critical", count(
      `,${ref}K2:K,"P1 Critical"`
    )],

    ["P3 Routine", count(
      `,${ref}K2:K,"P3 Routine"`
    )],

    ["Resolved", count(
      `,${ref}L2:L,"Resolved"`
    )],

    ["Unresolved", "=B6-B9"],

    ["Average Resolution Hours",
      `=IFERROR(AVERAGEIFS(${ref}O2:O,` +
      `${dateCriteria},${ref}L2:L,"Resolved"),"N/A")`],

    ["SLA Met", count(
      `,${ref}Q2:Q,"Met"`
    )],

    ["SLA Breached", count(
      `,${ref}Q2:Q,"Breached"`
    )],

    ["Resolution SLA Compliance",
      '=IFERROR(B12/(B12+B13),"N/A")'],

    ["Missing/Invalid Resolution Duration", count(
      `,${ref}Q2:Q,"Missing/invalid duration"`
    )],

    ["Open Overdue Tickets", count(
      `,${ref}Q2:Q,"Open - Overdue"`
    )]
  ];

  sheet.getRange("A5:B5")
    .setValues([["Metric", "Value"]])
    .setBackground("#DCE6F1")
    .setFontWeight("bold");

  metrics.forEach((metric, i) => {
    sheet.getRange(i + 6, 1).setValue(metric[0]);
    sheet.getRange(i + 6, 2).setFormula(metric[1]);
  });

  sheet.getRange("B11").setNumberFormat("0.00");
  sheet.getRange("B14").setNumberFormat("0.00%");

  sheet.getRange("D5:E5")
    .setValues([["Issue Category", "Tickets"]])
    .setBackground("#DCE6F1")
    .setFontWeight("bold");

  const categories = [
    "Hardware",
    "Network / Wi-Fi",
    "Software / License",
    "Account / Access",
    "VPN",
    "Security",
    "Other"
  ];

  categories.forEach((category, i) => {
    sheet.getRange(i + 6, 4).setValue(category);

    sheet.getRange(i + 6, 5).setFormula(
      count(`,${ref}H2:H,D${i + 6}`)
    );
  });

  // Normalize known sample vendor aliases for reporting.
  sheet.getRange("D15:E15")
    .setValues([["Vendor", "Associated Tickets"]])
    .setBackground("#DCE6F1")
    .setFontWeight("bold");

  const vendorFormula =
    `=IFERROR(QUERY(FILTER(` +
    `ARRAYFORMULA(IF(TRIM(${ref}M2:M)="","Unknown",` +
    `IF(LOWER(TRIM(${ref}M2:M))="act","act fibernet",` +
    `LOWER(TRIM(${ref}M2:M))))),` +
    `${ref}B2:B>=$B$2,${ref}B2:B<$B$3+1),` +
    `"select Col1,count(Col1) group by Col1 ` +
    `order by count(Col1) desc ` +
    `label Col1 '',count(Col1) ''",0),"No tickets")`;

  sheet.getRange("D16").setFormula(vendorFormula);

  sheet.setColumnWidth(1, 300);
  sheet.setColumnWidth(2, 145);
  sheet.setColumnWidth(3, 30);
  sheet.setColumnWidth(4, 200);
  sheet.setColumnWidth(5, 145);

  sheet.setFrozenRows(5);

  sheet.getRange("A6:B16")
    .setBorder(true, true, true, true, true, true);

  // Add only one category chart.
  if (sheet.getCharts().length === 0) {
    const chart = sheet.newChart()
      .setChartType(Charts.ChartType.COLUMN)
      .addRange(sheet.getRange("D5:E12"))
      .setPosition(19, 1, 0, 0)
      .setOption("title", "IT Tickets by Category")
      .setOption("legend", {position: "none"})
      .setOption("colors", ["#17365D"])
      .build();

    sheet.insertChart(chart);
  }
}


// ==================================================
// 12. SETUP INFORMATION AND ACCESS LINKS
// ==================================================

function configureInfo_(sheet, form, ss, props) {
  const info = [
    ["IT HELPDESK SETUP", "DETAILS"],
    ["Google Form URL", form.getPublishedUrl()],
    ["Form Edit URL", form.getEditUrl()],
    ["Google Sheet URL", ss.getUrl()],
    ["Alert Email",
      props.getProperty("ALERT_EMAIL") || "Not configured"],
    ["Slack Integration",
      props.getProperty("SLACK_WEBHOOK_URL")
        ? "Configured"
        : "Optional — not configured"],
    ["P1 Resolution SLA", "4 elapsed hours"],
    ["P3 Resolution SLA", "24 elapsed hours"],
    ["Live Tickets", "Ticket_Register"],
    ["Weekly Dashboard", "Weekly_MIS"],
    ["Sample Tickets", "Synthetic_Test_Data"],
    ["Sample Dashboard", "Synthetic_MIS"],
    ["Setup Updated", new Date()],
    ["Important",
      "Keep this workbook private; share a separate synthetic-only demo."],
    ["Resolution Procedure",
      "Set Status to Resolved and enter Resolved_At."],
    ["Weekly Reporting",
      "Review MIS and pass sanitized logs to the AI prompt."]
  ];

  sheet.getRange(1, 1, info.length, 2)
    .setValues(info);

  sheet.getRange("A1:B1")
    .setBackground("#17365D")
    .setFontColor("#FFFFFF")
    .setFontWeight("bold");

  sheet.setColumnWidth(1, 230);
  sheet.setColumnWidth(2, 650);
  sheet.getRange("B2:B16").setWrap(true);
  sheet.setFrozenRows(1);
}
