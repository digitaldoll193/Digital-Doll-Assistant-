(function () {
  const script = document.currentScript;
  const apiBase = script.getAttribute("data-api") || "http://localhost:3000";
  const clientId = script.getAttribute("data-client") || "digital-doll-assistant";
  const NOVA_AVATAR = "data:image/jpeg;base64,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";

  const css = `
    #dda-widget{position:fixed;right:22px;bottom:22px;z-index:999999;font-family:Arial,Helvetica,sans-serif}
    .dda-bubble{width:76px;height:76px;border-radius:50%;background:radial-gradient(circle at 35% 25%,#70dcff,#0877ff 45%,#111827 78%);box-shadow:0 0 25px #178bff,0 0 60px rgba(124,49,255,.55);border:2px solid rgba(255,255,255,.35);cursor:pointer;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:900;font-size:22px}
    .dda-panel{width:390px;max-width:calc(100vw - 28px);height:620px;max-height:calc(100vh - 120px);border-radius:26px;overflow:hidden;background:#070b14;border:1px solid rgba(80,166,255,.55);box-shadow:0 0 35px rgba(0,115,255,.35),0 20px 70px rgba(0,0,0,.7);display:none;flex-direction:column}
    .dda-header{background:linear-gradient(135deg,#05070d,#0e1b35 55%,#23104a);padding:18px;border-bottom:1px solid rgba(80,166,255,.35);color:#fff;position:relative;display:grid;grid-template-columns:54px 1fr;column-gap:12px;align-items:center}
    .dda-avatar{width:54px;height:54px;border-radius:50%;object-fit:cover;border:2px solid #70dcff;box-shadow:0 0 16px rgba(23,139,255,.65);grid-row:1/4}
    .dda-header-text{min-width:0}
    .dda-brand{font-size:22px;font-weight:800}.dda-sub{color:#b7cdfb;font-size:12px;margin-top:4px;text-transform:uppercase;letter-spacing:1.8px}.dda-status{margin-top:10px;color:#28ff7e;font-size:13px}.dda-close{position:absolute;top:17px;right:17px;background:transparent;color:white;border:none;font-size:25px;cursor:pointer}
    .dda-body{padding:16px;flex:1;overflow-y:auto;background:radial-gradient(circle at top right,rgba(0,118,255,.16),transparent 38%),radial-gradient(circle at bottom left,rgba(142,45,255,.16),transparent 35%),#070b14}
    .dda-msg{padding:12px 14px;border-radius:18px;margin:10px 0;line-height:1.45;font-size:14px}.dda-ai{background:rgba(255,255,255,.08);border:1px solid rgba(91,168,255,.25);color:#fff;border-top-left-radius:5px}.dda-user{background:linear-gradient(135deg,#0877ff,#7438ff);color:#fff;margin-left:45px;border-top-right-radius:5px}
    .dda-actions{display:grid;gap:9px;margin-top:12px}.dda-action{width:100%;padding:13px 14px;border-radius:14px;border:1px solid rgba(38,145,255,.65);background:rgba(11,25,48,.86);color:#fff;cursor:pointer;text-align:left;font-size:14px}
    .dda-form{display:grid;gap:9px;margin-top:12px}.dda-input,.dda-select,.dda-textarea{width:100%;box-sizing:border-box;background:rgba(255,255,255,.08);color:#fff;border:1px solid rgba(100,174,255,.35);border-radius:12px;padding:12px;outline:none}.dda-input::placeholder,.dda-textarea::placeholder{color:#9bb2d6}.dda-select option{color:#000}.dda-submit{background:linear-gradient(135deg,#0877ff,#7b37ff);color:white;border:none;border-radius:14px;padding:13px;font-weight:800;cursor:pointer}
    .dda-footer{border-top:1px solid rgba(80,166,255,.25);padding:12px;background:#05070d}.dda-row{display:flex;gap:8px}.dda-type{flex:1;background:rgba(255,255,255,.08);color:white;border:1px solid rgba(100,174,255,.35);border-radius:14px;padding:12px;outline:none}.dda-send{width:52px;border:none;border-radius:14px;background:#0877ff;color:white;font-size:18px;cursor:pointer}.dda-powered{color:#8299c5;text-align:center;font-size:11px;padding-top:8px}
  `;

  const style = document.createElement("style");
  style.innerHTML = css;
  document.head.appendChild(style);

  const root = document.createElement("div");
  root.id = "dda-widget";
  root.innerHTML = `
    <div class="dda-panel" id="ddaPanel">
      <div class="dda-header">
        <button class="dda-close" id="ddaClose">×</button>
        <img class="dda-avatar" src="${NOVA_AVATAR}" alt="Nova">
        <div class="dda-header-text">
          <div class="dda-brand">Digital Doll Assistant</div>
          <div class="dda-sub">The AI Employee That Works While You Sleep</div>
          <div class="dda-status">● Nova Online • 24/7 AI Business Assistant</div>
        </div>
      </div>
      <div class="dda-body" id="ddaBody"></div>
      <div class="dda-footer">
        <div class="dda-row">
          <input class="dda-type" id="ddaInput" placeholder="Type your message..." />
          <button class="dda-send" id="ddaSend">➤</button>
        </div>
        <div class="dda-powered">Powered by Digital Doll Assistant</div>
      </div>
    </div>
    <div class="dda-bubble" id="ddaBubble"><img src="${NOVA_AVATAR}" alt="Chat with Nova" style="width:100%;height:100%;border-radius:50%;object-fit:cover"></div>
  `;
  document.body.appendChild(root);

  const panel = document.getElementById("ddaPanel");
  const bubble = document.getElementById("ddaBubble");
  const close = document.getElementById("ddaClose");
  const body = document.getElementById("ddaBody");
  const input = document.getElementById("ddaInput");
  const send = document.getElementById("ddaSend");

  function scrollBottom(){ body.scrollTop = body.scrollHeight; }
  function ai(text){ const m=document.createElement("div"); m.className="dda-msg dda-ai"; m.innerHTML=text; body.appendChild(m); scrollBottom(); }
  function user(text){ const m=document.createElement("div"); m.className="dda-msg dda-user"; m.textContent=text; body.appendChild(m); scrollBottom(); }
  function actions(buttons){
    const wrap=document.createElement("div"); wrap.className="dda-actions";
    buttons.forEach(b=>{ const btn=document.createElement("button"); btn.className="dda-action"; btn.textContent=b.label; btn.onclick=b.onClick; wrap.appendChild(btn); });
    body.appendChild(wrap); scrollBottom();
  }

  function mainMenu(){
    ai(`👋 Welcome to <strong>Digital Doll Assistant</strong>.<br><br>I work while you sleep. I answer questions, capture leads, book appointments, and help businesses grow 24/7.<br><br>How can I help you today?`);
    actions([
      {label:"💎 Set Up Fee", onClick: setupFee},
      {label:"📅 Book Free Consultation", onClick: showLeadForm},
      {label:"💰 View Pricing", onClick: pricing},
      {label:"🤖 What Does The AI Do?", onClick: features},
      {label:"🏡 Real Estate AI Assistant", onClick: realEstate}
    ]);
  }

  function setupFee(){
    user("Set Up Fee");
    ai(`Our professional setup fee is <strong>$1,500</strong>.<br><br>This includes custom AI setup, business knowledge training, website installation, lead capture setup, appointment flow, CRM setup, testing, and launch support.<br><br>Monthly service is <strong>$297/month</strong>.`);
  }

  function pricing(){
    user("View Pricing");
    ai(`Digital Doll Assistant pricing:<br><br>✅ <strong>$1,500 setup fee</strong><br>✅ <strong>$297/month</strong><br><br>This gives your business a 24/7 AI assistant for lead capture, customer questions, appointments, CRM support, follow-ups, and automation.`);
  }

  function features(){
    user("What Does The AI Do?");
    ai(`<strong>Digital Doll Assistant includes:</strong><br><br>🤖 AI chat<br>📅 Appointment booking<br>🔄 Reschedule/cancel flows<br>📈 Lead capture<br>📧 Email support<br>📱 SMS follow-up<br>👥 CRM support<br>📊 Analytics<br>🔗 Integrations<br>🔒 Security`);
  }

  function realEstate(){
    user("Real Estate AI Assistant");
    ai(`For real estate, Digital Doll Assistant captures buyer and seller leads, qualifies prospects, answers listing questions, books consultations, schedules showings, and follows up automatically.`);
  }

  function showLeadForm(){
    user("Book Free Consultation");
    ai("Perfect. Fill this out and we’ll follow up about your AI assistant setup.");
    const form=document.createElement("form");
    form.className="dda-form";
    form.innerHTML=`
      <input class="dda-input" name="name" placeholder="Full Name" required />
      <input class="dda-input" name="phone" placeholder="Phone Number" required />
      <input class="dda-input" name="email" placeholder="Email Address" required />
      <input class="dda-input" name="business" placeholder="Business Name" />
      <select class="dda-select" name="industry">
        <option value="">Select Industry</option>
        <option>Real Estate</option><option>Medical</option><option>Legal</option><option>Beauty / Salon</option><option>Contractor / Home Services</option><option>Restaurant</option><option>Retail</option><option>Other</option>
      </select>
      <textarea class="dda-textarea" name="message" rows="3" placeholder="What do you want your AI assistant to help with?"></textarea>
     
     
<label>Preferred Appointment Date</label>
<input class="dda-input" type="date" name="appointmentDate" />
<label>Preferred Appointment Time</label>
<input class="dda-input" type="time" name="appointmentTime" />
   <button class="dda-submit" type="submit">Send My Request</button>
    `;
    form.onsubmit = async function(e) {
  e.preventDefault();

  const data = Object.fromEntries(
    new FormData(form).entries()
  );

  const button = form.querySelector("button");
  button.disabled = true;
  button.textContent = "Processing...";

  let leadSaved = false;

  try {
    const lead = await fetch(apiBase + "/api/leads", {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({
        ...data,
        clientId,
        source: "Digital Doll Website Chat"
      })
    });

    if (!lead.ok) {
      throw new Error("Lead submission failed");
    }

    leadSaved = true;

    if (
      clientId === "digital-doll-assistant" &&
      data.appointmentDate &&
      data.appointmentTime
    ) {
      const start = data.appointmentDate + "T" +
        data.appointmentTime + ":00";

      const utc = new Date(start + "Z");
      const eastern = new Intl.DateTimeFormat("en-US", {
        timeZone: "America/New_York",
        timeZoneName: "shortOffset"
      }).formatToParts(utc);

      const zone = eastern.find(
        p => p.type === "timeZoneName"
      ).value;

      const offset = zone === "GMT-4"
        ? "-04:00" : "-05:00";

      const booking = await fetch(apiBase + "/api/chat", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({
          clientId,
          message: [
            "CONFIRM BOOKING",
            start + offset,
            data.name.replace(/\|/g, ""),
            data.email.replace(/\|/g, "")
          ].join(" | ")
        })
      });

      if (!booking.ok) {
        throw new Error("Booking failed");
      }

      const result = await booking.json();
      form.remove();

      ai(String(result.reply || "Booking not confirmed.")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;"));

    } else {
      form.remove();
      ai("Thank you! Your request has been captured. Our team will follow up soon.");
    }

  } catch (error) {
    if (leadSaved) {
      form.remove();
      ai("Your request was saved, but your appointment could not be verified. Our team will follow up.");
    } else {
      ai("Unable to submit your request. Please try again.");
      button.disabled = false;
      button.textContent = "Send My Request";
    }
  }
};
    body.appendChild(form);
    scrollBottom();
  }

  async function sendMessage(){
    const text=input.value.trim();
    if(!text) return;
    user(text);
    input.value="";
    try{
      const res=await fetch(apiBase + "/api/chat", {
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body: JSON.stringify({message:text, clientId:clientId})
      });
      const data=await res.json();
      ai(data.reply);
    } catch (e) {
  ai("I’m having trouble connecting right now. Please try your message again in a moment.");
}
}

bubble.onclick = () => {
  bubble.style.display = "none";
  panel.style.display = "flex";

  if (!body.dataset.started) {
    body.dataset.started = "true";
    mainMenu();
  }
};

close.onclick = () => {
  panel.style.display = "none";
  bubble.style.display = "flex";
};

send.onclick = sendMessage;

input.addEventListener("keydown", (e) => {
  if (e.key === "Enter") sendMessage();
});

})();
  
