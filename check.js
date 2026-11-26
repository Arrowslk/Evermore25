const SUPABASE_URL = "https://jgulbaekrnuajuvxnbre.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpndWxiYWVrcm51YWp1dnhuYnJlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU2MDkyMDksImV4cCI6MjExMTE4NTIwOX0.PhYFbHGnDhUBNL2GO_WfpfsFS-Zx1i1DIAnp0Osytyw";
const ADMIN_PIN = "2025";

const params = new URLSearchParams(window.location.search);
const initialTicketId = (params.get("id") || "").trim();

const scannedIdDisplay = document.getElementById("scannedIdDisplay");
const verifyStatus = document.getElementById("verifyStatus");
const memberResult = document.getElementById("memberResult");
const adminPinForm = document.getElementById("adminPinForm");
const allMembersBox = document.getElementById("allMembersResult");
const manualSearchForm = document.getElementById("manualSearchForm");

const startScanBtn = document.getElementById("startScanBtn");
const stopScanBtn = document.getElementById("stopScanBtn");
const qrReaderEl = document.getElementById("qrReader");

let html5QrScanner = null;
let isScanning = false;

function extractTicketId(rawText) {
  const cleaned = String(rawText || "").trim();
  if (!cleaned) return "";

  try {
    const parsedUrl = new URL(cleaned);
    const idParam = parsedUrl.searchParams.get("id");
    if (idParam) return idParam.trim().toUpperCase();
  } catch (e) {
    // Not a full URL; check pattern below
  }

  const match = cleaned.match(/EM25-\d+/i);
  if (match) return match[0].toUpperCase();

  return cleaned.toUpperCase();
}

function showSingleMember(member) {
  document.getElementById("resTicketId").textContent = member.ticket_id;
  document.getElementById("resName").textContent = member.name;
  document.getElementById("resAddress").textContent = member.address;
  document.getElementById("resBatch").textContent = member.batch;
  document.getElementById("resStatus").textContent = member.status || "Registered";

  const photoLinkEl = document.getElementById("resPhotoLink");
  const photoPreviewEl = document.getElementById("resPhotoPreview");

  if (member.photo_url) {
    photoLinkEl.href = member.photo_url;
    photoLinkEl.style.display = "inline";
    photoPreviewEl.src = member.photo_url;
    photoPreviewEl.style.display = "block";
  } else {
    photoLinkEl.style.display = "none";
    photoPreviewEl.style.display = "none";
  }

  verifyStatus.textContent = "Ticket Verified!";
  memberResult.style.display = "block";
}

async function fetchMemberByTicketId(id) {
  const url = `${SUPABASE_URL}/rest/v1/evermore25_members?ticket_id=eq.${encodeURIComponent(id)}&select=*`;
  const res = await fetch(url, {
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`
    }
  });
  if (!res.ok) throw new Error("Failed to fetch member");
  const rows = await res.json();
  return rows && rows.length > 0 ? rows[0] : null;
}

async function lookupTicket(rawInput) {
  const cleanId = extractTicketId(rawInput);
  if (!cleanId) {
    verifyStatus.textContent = "Invalid QR code or Ticket ID.";
    return;
  }

  scannedIdDisplay.textContent = `Checking Ticket ID: ${cleanId}`;
  verifyStatus.textContent = "Fetching details from database...";
  memberResult.style.display = "none";

  try {
    const member = await fetchMemberByTicketId(cleanId);
    if (member) {
      showSingleMember(member);
    } else {
      verifyStatus.textContent = `Ticket ID (${cleanId}) not found in database.`;
    }
  } catch (err) {
    verifyStatus.textContent = "Could not connect to database. Check internet connection.";
  }
}

async function stopCameraScanner() {
  if (html5QrScanner && isScanning) {
    try {
      await html5QrScanner.stop();
      html5QrScanner.clear();
    } catch (e) {
      // Ignore stop errors
    }
  }
  isScanning = false;
  qrReaderEl.style.display = "none";
  stopScanBtn.style.display = "none";
  startScanBtn.style.display = "inline-flex";
}

startScanBtn.addEventListener("click", async function () {
  if (typeof Html5Qrcode === "undefined") {
    verifyStatus.textContent = "QR Scanner library failed to load. Check internet connection.";
    return;
  }

  verifyStatus.textContent = "Starting back camera...";
  qrReaderEl.style.display = "block";
  startScanBtn.style.display = "none";
  stopScanBtn.style.display = "inline-flex";

  try {
    html5QrScanner = new Html5Qrcode("qrReader");
    isScanning = true;

    await html5QrScanner.start(
      { facingMode: "environment" },
      { fps: 10, qrbox: { width: 220, height: 220 } },
      async (decodedText) => {
        await stopCameraScanner();
        await lookupTicket(decodedText);
      },
      () => {
        // Ignore frame-by-frame scan misses
      }
    );

    verifyStatus.textContent = "Point camera at the Ticket QR code...";
  } catch (err) {
    await stopCameraScanner();
    verifyStatus.textContent = "Camera access denied or unavailable. Use HTTPS or enter Ticket ID below.";
  }
});

stopScanBtn.addEventListener("click", async function () {
  await stopCameraScanner();
  verifyStatus.textContent = "Camera stopped.";
});

manualSearchForm.addEventListener("submit", async function (e) {
  e.preventDefault();
  const val = document.getElementById("manualTicketInput").value;
  await lookupTicket(val);
});

async function fetchAllMembers() {
  const url = `${SUPABASE_URL}/rest/v1/evermore25_members?select=*&order=created_at.desc`;
  const res = await fetch(url, {
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`
    }
  });
  if (!res.ok) throw new Error("Failed to load members list");
  return await res.json();
}

function renderAllMembersList(members) {
  if (!members || members.length === 0) {
    allMembersBox.innerHTML = "<p class='detail-row'>No registered members found yet.</p>";
    allMembersBox.style.display = "block";
    return;
  }

  const cardsHtml = members
    .map(
      (m, idx) => `
      <div style="padding: 12px; margin-bottom: 10px; border-radius: 12px; background: #ffffff; border: 1px solid rgba(212,175,55,0.35);">
        <p class="detail-row"><strong>#${idx + 1} • ${m.ticket_id}</strong> — ${m.name}</p>
        <p class="detail-row"><strong>Batch:</strong> ${m.batch} | <strong>Status:</strong> ${m.status || "Registered"}</p>
        <p class="detail-row"><strong>Address:</strong> ${m.address}</p>
        ${
          m.photo_url
            ? `<p class="detail-row"><a href="${m.photo_url}" target="_blank" rel="noopener">View Photo</a></p>`
            : ""
        }
      </div>
    `
    )
    .join("");

  allMembersBox.innerHTML = `
    <p class="detail-row"><strong>All Registered Members (${members.length})</strong></p>
    ${cardsHtml}
  `;
  allMembersBox.style.display = "block";
}

// Auto-lookup if opened directly via ?id=EM25-...
if (initialTicketId) {
  lookupTicket(initialTicketId);
}

// Admin PIN -> Show all registered members
adminPinForm.addEventListener("submit", async function (e) {
  e.preventDefault();

  const enteredPin = document.getElementById("adminPinInput").value.trim();
  if (enteredPin !== ADMIN_PIN) {
    verifyStatus.textContent = "Invalid Admin PIN.";
    allMembersBox.style.display = "none";
    return;
  }

  verifyStatus.textContent = "Loading all registered members...";
  try {
    const members = await fetchAllMembers();
    verifyStatus.textContent = `Admin Verified! Total members: ${members.length}`;
    renderAllMembersList(members);
  } catch (err) {
    verifyStatus.textContent = "Failed to fetch members list.";
  }
});
