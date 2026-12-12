"use strict";

// 在這裡填入正式電話和地址，九頁頁尾會共用。電話可包含區碼、空格與連字號。
const storeContact = {
  phone: "：0912345678",
  address: "：台南市東區無此路123號",
};

function renderStoreContact() {
  const phone = storeContact.phone.trim();
  const address = storeContact.address.trim();
  const phoneField = document.querySelector("[data-store-phone]");
  const addressField = document.querySelector("[data-store-address]");
  if (phoneField && phone) {
    const callable = phone.replace(/[\s()-]/g, "");
    if (/^\+?\d+$/.test(callable)) {
      const link = document.createElement("a");
      link.href = "tel:" + callable;
      link.textContent = phone;
      phoneField.replaceChildren(link);
    } else {
      phoneField.textContent = phone;
    }
  }
  if (addressField && address) addressField.textContent = address;

}

renderStoreContact();

// 商品與分類資料。換照片時修改該商品的 image 路徑，例如 image/mug.jpg。請保留商品 ID。
const categories = { kitchen: "廚房餐桌", cleaning: "清潔洗衣", storage: "收納整理" };
const products = [
  { id: "mug", category: "kitchen", name: "米白馬克杯", price: 159, art: "cup", image: "image/pexels-ekaterina-bolovtsova-6312233.jpg", description: "圓弧杯身和寬把手，適合擺在早餐桌或辦公桌。" },
  { id: "board", category: "kitchen", name: "木紋小砧板", price: 239, art: "board", image: "image/pexels-eva-bronzini-5964663.jpg", description: "小尺寸適合處理水果和輕食，掛孔方便晾乾。" },
  { id: "plate", category: "kitchen", name: "暖橘點心盤", price: 139, art: "plate", image: "image/pexels-elina-araja-1743227-5256538.jpg", description: "用來盛吐司、水果或下午茶點心。" },
  { id: "brush", category: "cleaning", name: "木柄清潔刷", price: 89, art: "brush", image: "image/pexels-brcunel-25560211.jpg", description: "握柄可幫助手指遠離水槽邊角，刷完後可掛起晾乾。" },
  { id: "cloth", category: "cleaning", name: "苔綠擦拭布", price: 59, art: "cloth", image: "image/pexels-cottonbro-5903817.jpg", description: "可放在水槽旁，方便隨手擦拭檯面。" },
  { id: "laundry", category: "cleaning", name: "高質洗衣籃", price: 99, art: "laundry", image: "image/pexels-karola-g-4959882.jpg", description: "洗衣前集中可堆放大量衣物。" },
  { id: "box", category: "storage", name: "純白收納盒", price: 199, art: "box", image: "image/pexels-kseniachernaya-5691662.jpg", description: "將文具、線材或手作工具集中在同一處。" },
  { id: "tray", category: "storage", name: "玄關置物盤", price: 169, art: "tray", image: "image/pexels-anna-nekrashevich-8989416.jpg", description: "靠近門口放置，出門前可以一眼找到鑰匙。" },
  { id: "basket", category: "storage", name: "編紋收納籃", price: 289, art: "basket", image: "image/pexels-kaderdygnn-31390662.jpg", description: "開口寬，適合收拾常拿取的布巾與配件。" },
];
// 選物指南的情境資料。各鍵值同時對應分類頁的檔名。
const scenes = {
  kitchen: { title: "準備一套順手的早餐用具", copy: "用杯子和點心盤搭配每天的早餐。料理區小的話，先留出放小砧板的位置。", art: "cup", image: "image/pexels-philomena-tabiri-essuman-1049212878-30993172.jpg" },
  cleaning: { title: "把洗衣小物集中在一起", copy: "洗衣袋放在髒衣籃旁，換衣時就能順手將小件衣物分類。", art: "laundry", image: "image/pexels-ron-lach-10558186.jpg" },
  storage: { title: "從容易堆滿的桌面開始", copy: "量過桌角和抽屜，再選一個容器，集中每天會找的東西。", art: "box", image: "image/pexels-faheem-ahamad-422934800-40756967.jpg" },
};
const productById = new Map(products.map(product => [product.id, product]));
const money = amount => `NT$ ${amount.toLocaleString("zh-TW")}`;
const byId = id => document.getElementById(id);
const fileMode = location.protocol === "file:";
const storageKey = "wen-home-cart-v1";
const notice = byId("notice");
let noticeTimer;

// 操作提示共用入口。新訊息出現時取消上一個自動關閉計時。
function notify(message) {
  clearTimeout(noticeTimer);
  notice.textContent = message;
  noticeTimer = setTimeout(() => { notice.textContent = ""; }, 3200);
}

// 載入時檢查清單歷史，並忽略無效商品或超出範圍的數量。
function validateCart(raw) {
  if (!raw || !Array.isArray(raw.history) || !Number.isInteger(raw.cursor) ||
      raw.cursor < 0 || raw.cursor >= raw.history.length || raw.history.length > 21) return null;
  const history = raw.history.map(snapshot => Object.fromEntries(products.flatMap(({ id }) => {
    const quantity = snapshot?.[id];
    return Number.isInteger(quantity) && quantity > 0 && quantity <= 99 ? [[id, quantity]] : [];
  })));
  return { history, cursor: raw.cursor };
}

// 離線導覽優先讀取網址片段，其餘情況從瀏覽器儲存讀取。
function loadCart() {
  const fragment = fileMode && location.hash.startsWith("#list=") ? location.hash.slice(6) : "";
  try {
    if (fragment) {
      const incoming = validateCart(JSON.parse(decodeURIComponent(fragment)));
      if (incoming) return incoming;
    }
    return validateCart(JSON.parse(localStorage.getItem(storageKey))) ?? { history: [{}], cursor: 0 };
  } catch {
    return { history: [{}], cursor: 0 };
  }
}

let cart = loadCart();
const currentCart = () => cart.history[cart.cursor];
const cartList = byId("cart-list");

// 以檔案方式開頁時，將清單歷史附在站內連結上供下一頁讀取。
function updateFileLinks() {
  if (!fileMode) return;
  const fragment = cart.history.length > 1 ? "#list=" + encodeURIComponent(JSON.stringify(cart)) : "";
  for (const link of document.querySelectorAll("a[href]")) {
    const path = link.getAttribute("href").split("#")[0];
    if (/^[a-z]+\.html$/.test(path)) link.setAttribute("href", path + fragment);
  }
}

function refreshCart(message) {
  const serialized = JSON.stringify(cart);
  let storageFailed = false;
  try {
    localStorage.setItem(storageKey, serialized);
  } catch {
    storageFailed = true;
  }
  if (fileMode) {
    try {
      history.replaceState(null, "", "#list=" + encodeURIComponent(serialized));
    } catch {
      // The navigation links still carry the current snapshot.
    }
  }
  renderCart();
  updateFileLinks();
  notify(storageFailed ? `${message}。瀏覽器限制本機儲存` : message);
}

// 先在副本中檢查所有數量，再一次寫入新快照。復原後修改會捨棄舊的重做紀錄。
function changeCart(ids, delta, message) {
  const next = { ...currentCart() };
  for (const id of ids) {
    if (!productById.has(id)) return false;
    const quantity = (next[id] ?? 0) + delta;
    if (quantity > 99) {
      notify("單項商品最多可加入 99 件。");
      return false;
    }
    if (quantity > 0) next[id] = quantity;
    else delete next[id];
  }
  if (JSON.stringify(next) === JSON.stringify(currentCart())) return false;
  const history = [...cart.history.slice(0, cart.cursor + 1), next].slice(-21);
  cart = { history, cursor: history.length - 1 };
  refreshCart(message);
  if (delta > 0) {
    for (const badge of document.querySelectorAll("[data-cart-count]")) {
      if (!badge.getClientRects().length) continue;
      playFeedback(badge, [
        { transform: "translateY(0) scale(1)" },
        { transform: "translateY(-4px) scale(1.18)", offset: .42 },
        { transform: "translateY(0) scale(1)" },
      ], 320);
    }
  }
  return true;
}

// 由目前快照更新件數、商品列、小計及操作按鈕。
function renderCart() {
  const entries = Object.entries(currentCart());
  const total = entries.reduce((sum, [, quantity]) => sum + quantity, 0);
  menu.setAttribute("aria-label", total ? `選單，購物清單 ${total} 件` : "選單");
  for (const badge of document.querySelectorAll("[data-cart-count]")) {
    badge.textContent = total;
    badge.hidden = total === 0;
  }
  if (!cartList) return;
  const subtotal = entries.reduce((sum, [id, quantity]) => sum + productById.get(id).price * quantity, 0);
  byId("cart-summary").textContent = total ? `共 ${total} 件 · 小計 ${money(subtotal)}` : "購物清單目前是空的。";
  byId("undo").disabled = cart.cursor === 0;
  byId("redo").disabled = cart.cursor === cart.history.length - 1;
  cartList.innerHTML = entries.map(([id, quantity]) => {
    const { name, price } = productById.get(id);
    return `<li class="cart-row"><div><strong>${name}</strong><br>${money(price)} × ${quantity}</div><div class="actions">
      <button type="button" data-id="${id}" data-action="minus" aria-label="減少一件 ${name}">−</button>
      <button type="button" data-id="${id}" data-action="plus" aria-label="增加一件 ${name}">＋</button>
      <button type="button" data-id="${id}" data-action="remove" aria-label="移除 ${name}">移除</button>
    </div></li>`;
  }).join("");
}

if (cartList) {
  cartList.addEventListener("click", event => {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const { id, action } = button.dataset;
    const delta = { minus: -1, plus: 1, remove: -currentCart()[id] }[action];
    if (changeCart([id], delta, "已更新購物清單")) {
      (cartList.querySelector(`[data-id="${id}"][data-action="${action}"]`) ??
        cartList.querySelector("button") ?? byId("undo")).focus();
    }
  });
  for (const [id, step, message] of [["undo", -1, "已復原清單變更"], ["redo", 1, "已重做清單變更"]]) {
    byId(id).addEventListener("click", () => {
      cart.cursor += step;
      refreshCart(message);
      if (byId(id).disabled) byId(id === "undo" ? "redo" : "undo").focus();
    });
  }
}

// 行動導覽。小螢幕可切換選單，按 Escape 時收起並把焦點移回按鈕。
const menu = byId("menu-toggle");
const nav = byId("site-nav");
const wide = matchMedia("(min-width: 64rem)");

function setMenu(open) {
  menu.setAttribute("aria-expanded", String(open));
  nav.hidden = !wide.matches && !open;
}

menu.hidden = false;
setMenu(false);
menu.addEventListener("click", () => setMenu(menu.getAttribute("aria-expanded") !== "true"));
wide.addEventListener("change", () => setMenu(false));
byId("site-nav").parentElement.addEventListener("keydown", event => {
  if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
    setMenu(false);
    menu.focus();
  }
});

const introNodes = [...document.querySelectorAll("[data-intro]")];
const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
const feedbackAnimations = new WeakMap();
let introAnimations = [];

// 新回饋會取消同一元素的上一次動畫，快速點按或重算時不會疊加。
function playFeedback(element, frames, duration) {
  feedbackAnimations.get(element)?.cancel();
  if (motionPreference.matches || !element.animate) return;
  feedbackAnimations.set(element, element.animate(frames, { duration, easing: "ease-out" }));
}

// 首頁開場。文案與主圖依序出現，減少動態時直接顯示。
function playIntro() {
  introAnimations.forEach(animation => animation.cancel());
  introAnimations = [];
  if (!introNodes.length || motionPreference.matches || !introNodes[0].animate) return;
  const duration = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--motion")) * 1000;
  introAnimations = introNodes.map((node, index) => node.animate(
    [{ opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "translateY(0)" }],
    { duration, delay: index * 130, easing: "ease-out", fill: "backwards" }
  ));
}

motionPreference.addEventListener("change", playIntro);
playIntro();

// 先綁定載入事件再指定圖片路徑。只在成功載入後顯示照片。
function loadPhotos(container) {
  for (const photo of container.querySelectorAll("img[data-photo]")) {
    photo.addEventListener("load", () => {
      photo.parentElement.classList.add("has-photo");
      photo.hidden = false;
      if (photo.parentElement.classList.contains("hero-art")) {
        photo.parentElement.setAttribute("aria-label", "阿蚊的生活百貨主視覺");
      }
    }, { once: true });
    photo.src = photo.dataset.photo;
  }
}

loadPhotos(document);

// 將游標在主圖中的位置換算成 -1 到 1，交給 CSS 控制各圖層的位移。
const heroArt = document.querySelector(".hero-art");
if (heroArt) {
  const canTrackPointer = matchMedia("(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference)");

  function resetHeroPointer() {
    heroArt.classList.remove("is-tracking-pointer");
    heroArt.style.removeProperty("--hero-pointer-x");
    heroArt.style.removeProperty("--hero-pointer-y");
  }

  heroArt.addEventListener("pointermove", event => {
    if (event.pointerType !== "mouse" || !canTrackPointer.matches) return;
    const bounds = heroArt.getBoundingClientRect();
    const offset = (position, start, size) => Math.max(-1, Math.min(1, (position - start) / size * 2 - 1));
    heroArt.style.setProperty("--hero-pointer-x", offset(event.clientX, bounds.left, bounds.width));
    heroArt.style.setProperty("--hero-pointer-y", offset(event.clientY, bounds.top, bounds.height));
    heroArt.classList.add("is-tracking-pointer");
  });
  heroArt.addEventListener("pointerleave", resetHeroPointer);
  heroArt.addEventListener("pointercancel", resetHeroPointer);
  canTrackPointer.addEventListener("change", resetHeroPointer);
}

const productList = byId("product-list");
const categorySelect = byId("category");
const sortSelect = byId("sort");
const artMarkup = product => `<div class="product-art ${product.art}" aria-hidden="true">
  <span></span><img class="site-photo" data-photo="${product.image}" alt="" hidden></div>`;

// 依分類和排序產生商品卡片，再為卡片載入照片。
function renderProducts() {
  const category = categorySelect?.value ?? productList.dataset.category;
  const featured = ["mug", "brush", "box"];
  const visible = products.filter(product => category === "all" || category === product.category ||
    (category === "featured" && featured.includes(product.id)));
  if (sortSelect?.value === "asc") visible.sort((first, second) => first.price - second.price);
  if (sortSelect?.value === "desc") visible.sort((first, second) => second.price - first.price);
  const count = byId("product-count");
  if (count) count.textContent = `共 ${visible.length} 件商品`;
  productList.innerHTML = visible.map(product => `<article class="product">${artMarkup(product)}
    <div class="product-info"><small>${categories[product.category]} · 示意商品</small>
    <h3>${product.name}</h3><strong>${money(product.price)}</strong>
    <div class="actions"><button type="button" data-details="${product.id}" aria-label="查看 ${product.name} 詳情">查看詳情</button>
    <button type="button" data-add="${product.id}" aria-label="將 ${product.name} 加入清單">加入清單</button></div></div></article>`).join("");
  loadPhotos(productList);
}

// 商品卡片共用一組點擊事件。關閉詳情後將焦點送回原按鈕。
if (productList) {
  const dialog = document.createElement("dialog");
  dialog.setAttribute("aria-labelledby", "detail-title");
  document.body.append(dialog);
  let opener;
  dialog.addEventListener("close", () => opener?.focus());
  dialog.addEventListener("click", event => {
    const button = event.target.closest("[data-add]");
    if (button) {
      const product = productById.get(button.dataset.add);
      if (changeCart([product.id], 1, `已加入 ${product.name}`)) dialog.close();
      else dialog.querySelector("[role='status']").textContent = notice.textContent;
    }
  });
  productList.addEventListener("click", event => {
    const button = event.target.closest("button");
    const product = productById.get(button?.dataset.details ?? button?.dataset.add);
    if (!product) return;
    if (button.dataset.add) {
      changeCart([product.id], 1, `已加入 ${product.name}`);
      return;
    }
    opener = button;
    dialog.innerHTML = `<div class="actions"><form method="dialog"><button autofocus>關閉</button></form></div>
      ${artMarkup(product)}<h2 id="detail-title">${product.name}</h2>
      <p>${product.description}</p><p><strong>${money(product.price)}</strong></p>
      <button type="button" class="primary" data-add="${product.id}">加入清單</button><p role="status"></p>`;
    loadPhotos(dialog);
    dialog.showModal();
  });
  categorySelect?.addEventListener("change", renderProducts);
  sortSelect?.addEventListener("change", renderProducts);
  renderProducts();
}

const scene = byId("scene");
const progress = byId("reading-progress");

// 使用情境鍵值同步更新說明、插畫、連結和按鈕選中狀態。
function selectScene(key) {
  const { title, copy, art, image } = scenes[key];
  scene.dataset.scene = key;
  byId("scene-title").textContent = title;
  byId("scene-copy").textContent = copy;
  const sceneArt = byId("scene-art");
  const photo = byId("scene-photo");
  sceneArt.className = "product-art " + art;
  photo.hidden = true;
  photo.onload = () => {
    sceneArt.classList.add("has-photo");
    photo.hidden = false;
  };
  photo.src = image;
  byId("scene-link").href = key + ".html";
  for (const button of byId("scene-controls").querySelectorAll("button")) {
    button.setAttribute("aria-pressed", String(button.dataset.scene === key));
  }
  updateFileLinks();
}

let progressFrame;
// 在下一個畫面更新捲動進度。以可捲動高度為分母計算百分比。
function updateProgress() {
  cancelAnimationFrame(progressFrame);
  progressFrame = requestAnimationFrame(() => {
    const range = document.documentElement.scrollHeight - window.innerHeight;
    progress.value = range > 0 ? Math.max(0, Math.min(100, scrollY / range * 100)) : 100;
  });
}

if (scene) {
  byId("scene-controls").addEventListener("click", event => {
    const button = event.target.closest("button[data-scene]");
    if (!button || button.dataset.scene === scene.dataset.scene) return;
    selectScene(button.dataset.scene);
    // 點按和鍵盤都走同一個切換流程。快速切換時會取消上一輪淡入。
    if (!wide.matches && scene.getBoundingClientRect().top >= window.innerHeight) {
      scene.scrollIntoView({ block: "start" });
    }
    playFeedback(scene, [{ opacity: .45 }, { opacity: 1 }], 280);
  });
  selectScene("kitchen");
  window.addEventListener("scroll", updateProgress, { passive: true });
  window.addEventListener("resize", updateProgress);
  window.addEventListener("pageshow", updateProgress);
  new ResizeObserver(updateProgress).observe(document.body);
  updateProgress();
}

// 搜尋不同品項的組合，留下件數相同且總價最接近預算的一組。
function findCombination(budget, count) {
  let best = { total: -1, items: [] };
  function search(start, items, total) {
    if (items.length === count) {
      if (total > best.total) best = { total, items };
      return;
    }
    for (let index = start; index < products.length; index++) {
      const product = products[index];
      if (total + product.price <= budget) search(index + 1, [...items, product], total + product.price);
    }
  }
  search(0, [], 0);
  return best;
}

// 預算表單。輸入改變先清除舊結果，送出驗證後才更新配對。
const budgetForm = byId("budget-form");
if (budgetForm) {
  const amount = byId("amount");
  const pieces = byId("pieces");
  const status = byId("budget-status");
  const result = byId("budget-result");
  const initial = status.textContent;
  let match;

  function clearBudget() {
    feedbackAnimations.get(status)?.cancel();
    feedbackAnimations.get(result)?.cancel();
    match = null;
    amount.removeAttribute("aria-invalid");
    amount.setAttribute("aria-describedby", "budget-hint");
    status.textContent = initial;
    result.replaceChildren();
  }

  budgetForm.addEventListener("input", clearBudget);
  budgetForm.addEventListener("reset", clearBudget);
  budgetForm.addEventListener("submit", event => {
    event.preventDefault();
    clearBudget();
    const input = amount.value.trim();
    const budget = Number(input);
    const error = !input ? "請先輸入預算金額。" :
      !/^\d+$/.test(input) ? "請輸入整數金額，例如 500。" :
      budget < 1 || budget > 10000 ? "預算須介於 1 到 10,000 元。" : "";
    if (error) {
      amount.setAttribute("aria-invalid", "true");
      amount.setAttribute("aria-describedby", "budget-hint budget-status");
      status.textContent = error;
      amount.focus();
      return;
    }
    match = findCombination(budget, Number(pieces.value));
    if (!match.items.length) {
      status.textContent = "沒有符合的組合，請調高預算或減少件數。";
      return;
    }
    status.textContent = `組合總額 ${money(match.total)}，剩餘 ${money(budget - match.total)}。`;
    result.innerHTML = `<ul>${match.items.map(product => `<li>${product.name} · ${money(product.price)}</li>`).join("")}</ul>
      <button class="primary" type="button" data-add-match>整組加入清單</button>`;
    // 窄螢幕的結果可能在表單下方，先讓金額進入畫面再播放。
    if (!wide.matches && status.getBoundingClientRect().bottom > window.innerHeight) {
      status.scrollIntoView({ block: "nearest" });
    }
    for (const element of [status, result]) {
      playFeedback(element, [{ opacity: 0, transform: "translateY(5px)" }, { opacity: 1, transform: "translateY(0)" }], 300);
    }
  });
  result.addEventListener("click", event => {
    if (event.target.closest("[data-add-match]") && match) {
      changeCart(match.items.map(product => product.id), 1, "已將整組商品加入清單");
    }
  });
}

// 從瀏覽器快取返回頁面或其他分頁更新清單時，重新讀取儲存狀態。
window.addEventListener("pageshow", event => {
  if (event.persisted && !fileMode) {
    cart = loadCart();
    renderCart();
  }
});
window.addEventListener("storage", event => {
  if (!fileMode && (event.key === storageKey || event.key === null)) {
    cart = loadCart();
    renderCart();
  }
});
renderCart();
updateFileLinks();
