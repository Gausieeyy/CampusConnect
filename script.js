// ===== CampusConnect v2 =====
// Firebase = our backend. Auth = who you are. Firestore = the shared database.
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import { getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile, signOut } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import { getFirestore, collection, addDoc, onSnapshot, doc, updateDoc, deleteDoc, serverTimestamp, query, orderBy, where } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

// ---- State (data the page remembers while it is open) ----
let listings = [], messages = [];
let user = null, db, auth;
let activeFilter = "all", editingId = null, photoData = "";
let activeThread = null, detailId = null, pendingPage = null, authMode = "login", unsubMsgs = null;
const PROTECTED = ["report", "mine", "messages"]; // pages that need login
const $ = id => document.getElementById(id);

// ---- Small helpers ----
// escapeHTML stops users from injecting HTML/JS into the page (XSS protection).
const escapeHTML = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const iconFor = c => ({"Electronics":"🎧","Documents":"🪪","Books & stationery":"📘","Accessories":"🔑","Clothing":"🧥","Other":"🎒"})[c] || "📦";
const safePhoto = p => (typeof p === "string" && p.startsWith("data:image/")) ? escapeHTML(p) : "";
function formatDate(v){
  if(!v) return "Date not provided";
  const d = new Date(v + "T00:00:00");
  return isNaN(d) ? escapeHTML(v) : d.toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});
}
const activeItems = () => listings.filter(x => !x.recovered);
const myName = () => user?.displayName || user?.email?.split("@")[0] || "Student";
function showToast(msg){
  const t = $("toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(showToast.t); showToast.t = setTimeout(() => t.classList.remove("show"), 3200);
}

// ---- Navigation ----
function navigate(page){
  if(PROTECTED.includes(page) && !user){ pendingPage = page; openAuth(); return; }
  document.querySelectorAll(".page").forEach(p => p.hidden = true);
  $("page-" + page).hidden = false;
  document.querySelectorAll(".nav-link").forEach(b => b.classList.toggle("active", b.dataset.page === page));
  if(page === "home") renderHome();
  if(page === "browse") renderBrowse();
  if(page === "mine") renderMine();
  if(page === "messages") renderMessages();
  if(page === "report" && !editingId) resetForm();
  window.scrollTo({top:0,behavior:"smooth"});
}
// Re-draw whichever page is open when data changes live.
function refresh(){
  renderHome();
  if(!$("page-browse").hidden) renderBrowse();
  if(!$("page-mine").hidden) renderMine();
  if(!$("page-messages").hidden) renderMessages();
  if(!$("page-detail").hidden && detailId) showDetail(detailId, false);
}

// ---- Rendering listings ----
function cardTemplate(item, showStatus){
  const ph = safePhoto(item.photo);
  const image = ph ? `<img class="item-photo" src="${ph}" alt="Photo of ${escapeHTML(item.name)}">` : `<div class="item-emoji" aria-hidden="true">${iconFor(item.category)}</div>`;
  const status = showStatus && item.recovered ? `<span class="pill done">recovered</span>` : `<span class="pill ${item.type}">${item.type}</span>`;
  return `<article class="listing-card">
    <div class="listing-top">${status}<span class="category">${escapeHTML(item.category)}</span></div>
    ${image}<h3>${escapeHTML(item.name)}</h3><p>⌖ ${escapeHTML(item.location)}</p><p>${escapeHTML(item.description)}</p>
    <div class="listing-meta"><span>${formatDate(item.date)}</span><button class="small-link" data-detail="${escapeHTML(item.id)}">View details →</button></div>
  </article>`;
}
function renderHome(){
  $("stat-active").textContent = activeItems().length;
  $("stat-lost").textContent = activeItems().filter(x => x.type === "lost").length;
  $("stat-recovered").textContent = listings.filter(x => x.recovered).length;
  const recent = activeItems().slice(0,3);
  $("recent-listings").innerHTML = recent.length ? recent.map(i => cardTemplate(i)).join("") : `<div class="empty-state">No active reports yet. Be the first to add one!</div>`;
}
function renderBrowse(){
  const q = $("search-input").value.trim().toLowerCase(), cat = $("category-filter").value;
  const found = activeItems().filter(i =>
    (activeFilter === "all" || i.type === activeFilter) && (!cat || i.category === cat) &&
    [i.name,i.description,i.location,i.category].join(" ").toLowerCase().includes(q));
  $("results-count").textContent = `${found.length} ${found.length === 1 ? "listing" : "listings"} found`;
  $("all-listings").innerHTML = found.length ? found.map(i => cardTemplate(i)).join("") : `<div class="empty-state"><h3>No matching items</h3><p>Try another keyword or change the filters.</p></div>`;
}
function renderMine(){
  const mine = listings.filter(i => user && i.createdBy === user.uid);
  $("mine-listings").innerHTML = mine.length ? mine.map(i => cardTemplate(i, true)).join("") : `<div class="empty-state">You haven't posted anything yet.</div>`;
}

// ---- Detail page: owner sees edit/recover/delete, others see a contact box ----
function showDetail(id, go = true){
  const item = listings.find(x => x.id === id);
  if(!item){ if(go) return; navigate("browse"); return; }
  detailId = id;
  const isOwner = user && item.createdBy === user.uid;
  const ph = safePhoto(item.photo);
  let action = "";
  if(isOwner){
    action = `<div class="detail-actions">
      ${item.recovered ? `<span class="pill done">Recovered</span>` : `<button class="btn btn-primary" data-recover="${escapeHTML(id)}">Mark as recovered ✓</button>`}
      <button class="btn btn-outline" data-edit="${escapeHTML(id)}">Edit</button>
      <button class="btn btn-danger" data-delete="${escapeHTML(id)}">Delete</button></div>`;
  } else if(item.recovered){
    action = `<p class="contact-unavailable">This item has been marked recovered by its poster.</p>`;
  } else if(user){
    action = `<div class="contact-box"><strong>Contact ${escapeHTML(item.ownerName || "the poster")}</strong>
      <textarea id="contact-text" rows="3" maxlength="500" placeholder="Describe something only the real owner would know…"></textarea>
      <button class="btn btn-primary" data-send="${escapeHTML(id)}">Send private message</button></div>`;
  } else {
    action = `<div class="contact-box"><strong>Want to contact the poster?</strong><p class="detail-description">Log in to send a private message.</p><button class="btn btn-primary" data-auth-open>Log in</button></div>`;
  }
  $("detail-content").innerHTML = `<article class="detail-panel">
    <div class="listing-top"><span class="pill ${item.type}">${item.type}</span><span class="category">${escapeHTML(item.category)}</span></div>
    ${ph ? `<img class="detail-photo" src="${ph}" alt="Photo of ${escapeHTML(item.name)}">` : `<div class="item-emoji">${iconFor(item.category)}</div>`}
    <h2>${escapeHTML(item.name)}</h2><p class="detail-description">${escapeHTML(item.description)}</p>
    <div class="detail-grid">
      <div class="detail-field"><small>Campus location</small><strong>${escapeHTML(item.location)}</strong></div>
      <div class="detail-field"><small>Date</small><strong>${formatDate(item.date)}</strong></div>
      <div class="detail-field"><small>Posted by</small><strong>${escapeHTML(item.ownerName || "Student")}</strong></div>
      <div class="detail-field"><small>Status</small><strong>${item.recovered ? "Recovered" : "Active"}</strong></div>
    </div>${action}
    <p class="detail-description"><strong>Safety:</strong> Never share OTPs or ID numbers. Hand over items in a public place or via campus security.</p>
  </article>`;
  if(go) navigate("detail");
}

// ---- Owner actions (the database rules ALSO enforce owner-only, so this can't be bypassed) ----
async function recoverItem(id){
  const item = listings.find(x => x.id === id);
  if(!item || item.createdBy !== user?.uid) return showToast("Only the poster can do this.");
  if(!confirm("Mark as recovered? It will leave active searches for everyone.")) return;
  try{ await updateDoc(doc(db,"listings",id),{recovered:true,updatedAt:serverTimestamp()}); showToast("Marked as recovered."); }
  catch(e){ console.error(e); showToast("Could not update. Try again."); }
}
async function deleteItem(id){
  if(!confirm("Delete this report permanently?")) return;
  try{ await deleteDoc(doc(db,"listings",id)); showToast("Report deleted."); detailId = null; navigate("mine"); }
  catch(e){ console.error(e); showToast("Could not delete."); }
}
function startEdit(id){
  const i = listings.find(x => x.id === id); if(!i) return;
  editingId = id; photoData = "";
  $("report-type").value = i.type; $("report-category").value = i.category; $("item-name").value = i.name;
  $("item-location").value = i.location; $("item-date").value = i.date; $("item-description").value = i.description;
  $("report-title").textContent = "Edit report"; $("submit-text").textContent = "Save changes";
  navigate("report");
}
function resetForm(){
  editingId = null; photoData = ""; $("report-form").reset();
  $("item-date").value = new Date().toISOString().slice(0,10);
  $("photo-preview").hidden = true; $("photo-preview").innerHTML = ""; $("form-message").textContent = "";
  $("report-title").textContent = "Report an item"; $("submit-text").textContent = "Submit report";
}

// ---- Create / update a report ----
async function handleReport(e){
  e.preventDefault();
  if(!user) return openAuth();
  const data = {
    type:$("report-type").value, category:$("report-category").value, name:$("item-name").value.trim(),
    location:$("item-location").value.trim(), date:$("item-date").value, description:$("item-description").value.trim()
  };
  if(!data.name || !data.location || !data.date || !data.description){ $("form-message").textContent = "Please complete all required fields."; return; }
  if(photoData) data.photo = photoData;
  try{
    if(editingId){ await updateDoc(doc(db,"listings",editingId),{...data,updatedAt:serverTimestamp()}); showToast("Changes saved."); }
    else { await addDoc(collection(db,"listings"),{...data,recovered:false,createdBy:user.uid,ownerName:myName(),createdAt:serverTimestamp()}); showToast("Report published."); }
    resetForm(); navigate(editingId ? "mine" : "browse");
  }catch(err){ console.error(err); $("form-message").textContent = "Could not save. Check Firestore rules and try again."; }
}
// Shrinks a photo to ~640px JPEG so it fits inside a Firestore document.
function compress(file){
  return new Promise((ok, fail) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(1, 640 / Math.max(img.width, img.height)), c = document.createElement("canvas");
      c.width = img.width * s; c.height = img.height * s;
      c.getContext("2d").drawImage(img,0,0,c.width,c.height); URL.revokeObjectURL(url);
      ok(c.toDataURL("image/jpeg",.6));
    };
    img.onerror = fail; img.src = url;
  });
}
async function handlePhoto(file){
  photoData = ""; $("photo-preview").hidden = true;
  if(!file) return;
  if(!file.type.startsWith("image/")) return showToast("Please choose an image file.");
  try{
    photoData = await compress(file);
    $("photo-preview").innerHTML = `<img src="${photoData}" alt="Selected item preview">`; $("photo-preview").hidden = false;
  }catch{ showToast("Could not read that image."); }
}

// ---- Messaging: one "thread" per listing + asker; both people can read it ----
async function sendMessage(listingId){
  const item = listings.find(x => x.id === listingId), text = $("contact-text").value.trim();
  if(!item || !text) return showToast("Write a message first.");
  await postMessage({threadId:`${listingId}_${user.uid}`, listingId, listingName:item.name, to:item.createdBy, toName:item.ownerName || "Poster", text});
  activeThread = `${listingId}_${user.uid}`; navigate("messages");
}
async function postMessage({threadId, listingId, listingName, to, toName, text}){
  try{
    await addDoc(collection(db,"messages"),{threadId, listingId, listingName, participants:[to,user.uid], from:user.uid, fromName:myName(), toName, text, createdAt:serverTimestamp()});
    return true;
  }catch(e){ console.error(e); showToast("Message failed to send."); return false; }
}
function renderMessages(){
  if(!user) return;
  const groups = {};
  messages.forEach(m => (groups[m.threadId] ||= []).push(m));
  const threads = Object.entries(groups).map(([id,arr]) => { arr.sort((a,b) => a.t - b.t); return {id, arr, last:arr[arr.length-1]}; }).sort((a,b) => b.last.t - a.last.t);
  const other = t => t.last.from === user.uid ? t.last.toName : t.last.fromName;
  $("thread-list").innerHTML = threads.length ? threads.map(t => `<button class="thread-btn ${t.id === activeThread ? "active" : ""}" data-thread="${escapeHTML(t.id)}"><strong>${escapeHTML(t.last.listingName)}</strong><small>${escapeHTML(other(t))}: ${escapeHTML(t.last.text)}</small></button>`).join("") : `<div class="empty-state">No conversations yet. Open a listing and send a message.</div>`;
  const t = threads.find(x => x.id === activeThread);
  if(!t){ $("thread-view").innerHTML = `<p class="detail-description">Select a conversation.</p>`; return; }
  $("thread-view").innerHTML = `<h3>${escapeHTML(t.last.listingName)} · ${escapeHTML(other(t))}</h3>
    <div class="bubbles" id="bubbles">${t.arr.map(m => `<div class="bubble ${m.from === user.uid ? "me" : ""}">${escapeHTML(m.text)}</div>`).join("")}</div>
    <div class="reply-row"><input id="reply-text" maxlength="500" placeholder="Type a reply…"><button class="btn btn-primary" data-reply="${escapeHTML(t.id)}">Send</button></div>`;
  const b = $("bubbles"); if(b) b.scrollTop = b.scrollHeight;
}
async function sendReply(threadId){
  const text = $("reply-text").value.trim(); if(!text) return;
  const last = messages.filter(m => m.threadId === threadId).sort((a,b) => b.t - a.t)[0];
  const to = last.participants.find(p => p !== user.uid), toName = last.from === user.uid ? last.toName : last.fromName;
  await postMessage({threadId, listingId:last.listingId, listingName:last.listingName, to, toName, text});
}

// ---- Login / signup ----
function openAuth(){ $("auth-msg").textContent = ""; if(!$("auth-dialog").open) $("auth-dialog").showModal(); }
function setAuthMode(m){
  authMode = m; const s = m === "signup";
  $("auth-title").textContent = s ? "Create account" : "Log in"; $("auth-submit").textContent = s ? "Sign up" : "Log in";
  $("name-row").hidden = !s; $("auth-switch").textContent = s ? "Already have an account? Log in" : "New here? Create an account";
}
const authErrors = {"auth/invalid-credential":"Wrong email or password.","auth/email-already-in-use":"That email already has an account.","auth/weak-password":"Password must be at least 6 characters.","auth/popup-closed-by-user":"Sign-in window was closed.","auth/unauthorized-domain":"This website's domain is not authorized in Firebase."};
async function submitAuth(e){
  e.preventDefault(); const email = $("auth-email").value.trim(), pw = $("auth-password").value;
  try{
    if(authMode === "signup"){
      const c = await createUserWithEmailAndPassword(auth,email,pw);
      await updateProfile(c.user,{displayName:$("auth-name").value.trim() || email.split("@")[0]});
    } else await signInWithEmailAndPassword(auth,email,pw);
    $("auth-dialog").close(); renderAuth();
  }catch(err){ $("auth-msg").textContent = authErrors[err.code] || "Something went wrong. Try again."; }
}
async function googleLogin(){
  try{ await signInWithPopup(auth,new GoogleAuthProvider()); $("auth-dialog").close(); }
  catch(err){ $("auth-msg").textContent = authErrors[err.code] || "Google sign-in failed."; }
}
function renderAuth(){
  $("auth-area").innerHTML = user ? `<span class="user-chip">👤 ${escapeHTML(myName())}</span><button class="btn btn-outline btn-sm" data-logout>Log out</button>` : `<button class="btn btn-primary btn-sm" data-auth-open>Log in</button>`;
}

// ---- Live data from Firestore ----
function startListings(){
  onSnapshot(query(collection(db,"listings"),orderBy("createdAt","desc")), snap => {
    listings = snap.docs.map(d => ({id:d.id,...d.data()}));
    refresh();
    setStatus("Connected · reports sync across devices");
  }, err => { console.error(err); setStatus("Can't load reports. Check Firestore rules.", true); });
}
function startMessages(){
  // Only messages where I am a participant (the rules also enforce this).
  unsubMsgs = onSnapshot(query(collection(db,"messages"),where("participants","array-contains",user.uid)), snap => {
    messages = snap.docs.map(d => ({id:d.id,...d.data(),t:d.data().createdAt?.toMillis?.() || Date.now()}));
    if(!$("page-messages").hidden) renderMessages();
  }, err => console.error(err));
}
function setStatus(msg, bad){ const s = $("connection-status"); if(s){ s.textContent = msg; s.classList.toggle("error", !!bad); } }

function boot(){
  if(firebaseConfig.apiKey.includes("PASTE_")){ setStatus("Firebase setup required — see FIREBASE_SETUP.md", true); renderAuth(); renderHome(); return; }
  const app = initializeApp(firebaseConfig); auth = getAuth(app); db = getFirestore(app);
  startListings();
  onAuthStateChanged(auth, u => {
    user = u; renderAuth();
    if(unsubMsgs){ unsubMsgs(); unsubMsgs = null; messages = []; }
    if(u){ startMessages(); if(pendingPage){ const p = pendingPage; pendingPage = null; navigate(p); } }
    refresh();
  });
}

// ---- Click handling: one listener for every button using data-* attributes ----
document.addEventListener("click", e => {
  const g = sel => e.target.closest(sel);
  let b;
  if(b = g("[data-auth-open]")) return openAuth();
  if(g("[data-auth-close]")) return $("auth-dialog").close();
  if(g("[data-logout]")){ signOut(auth); detailId = null; navigate("home"); return; }
  if(b = g("[data-page]")){ if(b.dataset.page === "report") resetForm(); return navigate(b.dataset.page); }
  if(b = g("[data-detail]")) return showDetail(b.dataset.detail);
  if(b = g("[data-recover]")) return recoverItem(b.dataset.recover);
  if(b = g("[data-edit]")) return startEdit(b.dataset.edit);
  if(b = g("[data-delete]")) return deleteItem(b.dataset.delete);
  if(b = g("[data-send]")) return sendMessage(b.dataset.send);
  if(b = g("[data-reply]")) return sendReply(b.dataset.reply);
  if(b = g("[data-thread]")){ activeThread = b.dataset.thread; return renderMessages(); }
  if(b = g("[data-filter]")){
    activeFilter = b.dataset.filter;
    document.querySelectorAll(".tab").forEach(t => t.classList.toggle("active", t === b));
    renderBrowse();
  }
});
$("search-input").addEventListener("input", renderBrowse);
$("category-filter").addEventListener("change", renderBrowse);
$("report-form").addEventListener("submit", handleReport);
$("item-photo").addEventListener("change", e => handlePhoto(e.target.files[0]));
$("auth-form").addEventListener("submit", submitAuth);
$("google-btn").addEventListener("click", googleLogin);
$("auth-switch").addEventListener("click", () => setAuthMode(authMode === "login" ? "signup" : "login"));
$("item-date").value = new Date().toISOString().slice(0,10);
renderHome(); boot();
if(auth) onAuthStateChanged(auth, u => { if(u && u.isAnonymous) signOut(auth); });
