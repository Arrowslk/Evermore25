const SUPABASE_URL = "https://jgulbaekrnuajuvxnbre.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpndWxiYWVrcm51YWp1dnhuYnJlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU2MDkyMDksImV4cCI6MjExMTE4NTIwOX0.PhYFbHGnDhUBNL2GO_WfpfsFS-Zx1i1DIAnp0Osytyw";
const PHOTO_BUCKET = "evermore25-photos";

// Target Date: 2027 January 10 at 9:00 AM (+05:30 Sri Lanka Time) | Event: 9:00 AM to 4:30 PM at Aqua Hotel, Aluthgama
const targetDate = new Date("2027-01-10T09:00:00+05:30").getTime();
const daysEl = document.getElementById("days");
const hoursEl = document.getElementById("hours");
const minutesEl = document.getElementById("minutes");
const secondsEl = document.getElementById("seconds");

function updateCountdown() {
  const now = new Date().getTime();
  const diff = targetDate - now;

  if (diff <= 0) {
    daysEl.textContent = "00";
    hoursEl.textContent = "00";
    minutesEl.textContent = "00";
    secondsEl.textContent = "00";
    return;
  }

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);

  daysEl.textContent = String(days).padStart(2, "0");
  hoursEl.textContent = String(hours).padStart(2, "0");
  minutesEl.textContent = String(minutes).padStart(2, "0");
  secondsEl.textContent = String(seconds).padStart(2, "0");
}

updateCountdown();
setInterval(updateCountdown, 1000);

// Login Step -> Reveals Ticket Form
const loginForm = document.getElementById("loginForm");
const loginStatus = document.getElementById("loginStatus");
const ticketSection = document.getElementById("ticketSection");

loginForm.addEventListener("submit", function (e) {
  e.preventDefault();
  const user = document.getElementById("loginUser").value.trim();
  const code = document.getElementById("loginCode").value.trim();

  if (!user || !code) return;

  sessionStorage.setItem("evermore_logged_in_user", user);
  loginStatus.textContent = `Logged in as ${user}. Please fill your ticket details below.`;
  ticketSection.style.display = "block";
  ticketSection.scrollIntoView({ behavior: "smooth", block: "nearest" });
});

function generateUniqueTicketId() {
  const randomPart = Math.floor(100000 + Math.random() * 900000);
  return `EM25-${randomPart}`;
}

function buildScanUrl(ticketId) {
  const baseUrl = window.location.href.substring(0, window.location.href.lastIndexOf("/") + 1);
  return `${baseUrl}check.html?id=${encodeURIComponent(ticketId)}`;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

async function renderTicketImage(ticketId, memberName) {
  const scanUrl = buildScanUrl(ticketId);
  const tempQrContainer = document.getElementById("tempQrContainer");
  tempQrContainer.innerHTML = "";

  new QRCode(tempQrContainer, {
    text: scanUrl,
    width: 300,
    height: 300,
    colorDark: "#041f14",
    colorLight: "#ffffff",
    correctLevel: QRCode.CorrectLevel.H
  });

  await new Promise((r) => setTimeout(r, 140));

  const qrSource = tempQrContainer.querySelector("canvas") || tempQrContainer.querySelector("img");
  const canvas = document.getElementById("ticketCanvas");
  const ctx = canvas.getContext("2d");

  const templateImg = new Image();
  templateImg.src = "ticket.png";

  await new Promise((resolve) => {
    templateImg.onload = resolve;
    templateImg.onerror = () => {
      canvas.width = 1500;
      canvas.height = 500;
      ctx.fillStyle = "#041f14";
      ctx.fillRect(0, 0, 1500, 500);
      resolve();
    };
  });

  if (templateImg.complete && templateImg.naturalWidth > 0) {
    canvas.width = templateImg.naturalWidth;
    canvas.height = templateImg.naturalHeight;
    ctx.drawImage(templateImg, 0, 0, canvas.width, canvas.height);
  }

  const stubCenterX = Math.round(canvas.width * 0.89);
  const qrSize = Math.round(canvas.height * 0.42);
  const qrX = Math.round(stubCenterX - qrSize / 2);
  const qrY = Math.round(canvas.height * 0.36);
  const pad = Math.round(qrSize * 0.08);

  drawRoundedRect(ctx, qrX - pad, qrY - pad, qrSize + pad * 2, qrSize + pad * 2, 16);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.lineWidth = Math.max(3, Math.round(canvas.height * 0.008));
  ctx.strokeStyle = "#d4af37";
  ctx.stroke();

  if (qrSource) {
    ctx.drawImage(qrSource, qrX, qrY, qrSize, qrSize);
  }

  ctx.fillStyle = "#ffe28a";
  ctx.font = `700 ${Math.max(13, Math.round(canvas.height * 0.036))}px Poppins, sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText(ticketId, stubCenterX, qrY + qrSize + pad + Math.round(canvas.height * 0.055));

  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(255, 240, 184, 0.92)";
  ctx.font = `600 ${Math.max(14, Math.round(canvas.height * 0.038))}px Poppins, sans-serif`;
  ctx.fillText(memberName.toUpperCase(), Math.round(canvas.width * 0.055), Math.round(canvas.height * 0.68));

  const downloadBtn = document.getElementById("downloadTicketBtn");
  downloadBtn.href = canvas.toDataURL("image/png");
  downloadBtn.download = `${ticketId}-Evermore25-Ticket.png`;
}

async function uploadPhotoToSupabase(ticketId, file) {
  const cleanExt = (file.name.split(".").pop() || "jpg").replace(/[^a-zA-Z0-9]/g, "");
  const filePath = `${ticketId}_${Date.now()}.${cleanExt}`;

  const uploadRes = await fetch(
    `${SUPABASE_URL}/storage/v1/object/${PHOTO_BUCKET}/${encodeURIComponent(filePath)}`,
    {
      method: "POST",
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        "Content-Type": file.type || "image/jpeg",
        "x-upsert": "true"
      },
      body: file
    }
  );

  if (!uploadRes.ok) {
    throw new Error("Photo upload failed");
  }

  return `${SUPABASE_URL}/storage/v1/object/public/${PHOTO_BUCKET}/${encodeURIComponent(filePath)}`;
}

async function saveMemberToSupabase(record) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/evermore25_members`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal"
    },
    body: JSON.stringify(record)
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || "Database insert failed");
  }
}

const ticketForm = document.getElementById("ticketForm");
const ticketStatus = document.getElementById("ticketStatus");
const submitTicketBtn = document.getElementById("submitTicketBtn");
const downloadSection = document.getElementById("downloadSection");
const generatedIdText = document.getElementById("generatedIdText");

ticketForm.addEventListener("submit", async function (e) {
  e.preventDefault();

  const name = document.getElementById("fullName").value.trim();
  const address = document.getElementById("address").value.trim();
  const batch = document.getElementById("batch").value.trim();
  const photoFile = document.getElementById("photoInput").files[0];

  if (!photoFile) {
    ticketStatus.textContent = "Please select a photo.";
    return;
  }

  submitTicketBtn.disabled = true;
  submitTicketBtn.textContent = "Saving & Generating...";
  ticketStatus.textContent = "Uploading photo & saving registration to Supabase...";

  try {
    const ticketId = generateUniqueTicketId();
    const photoUrl = await uploadPhotoToSupabase(ticketId, photoFile);

    await saveMemberToSupabase({
      ticket_id: ticketId,
      name: name,
      address: address,
      batch: batch,
      photo_url: photoUrl,
      status: "Registered"
    });

    await renderTicketImage(ticketId, name);

    generatedIdText.textContent = `Ticket ID: ${ticketId} • ${name} (${batch}) • Aqua Hotel, Aluthgama (9:00 AM – 4:30 PM)`;
    downloadSection.style.display = "block";
    ticketStatus.textContent = "Saved to database! Download your ticket below.";
    downloadSection.scrollIntoView({ behavior: "smooth", block: "nearest" });
    ticketForm.reset();
  } catch (err) {
    ticketStatus.textContent = `Error: ${err.message || "Could not save registration."}`;
  } finally {
    submitTicketBtn.disabled = false;
    submitTicketBtn.textContent = "Submit & Generate Ticket";
  }
});
