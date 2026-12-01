// Keranjang di browser (tanpa backend). Disimpan di localStorage `mc-cart-v1`.
// Dimuat di setiap halaman lewat src/layouts/Site.astro; halaman /cart
// mengimpor fungsi yang sama untuk menampilkan dan mengubah isinya.
//
// Kontrak tombol: <button data-cart-add data-slug data-code data-name
// data-price data-url>, jumlah dari <input data-cart-qty> di [data-product]
// terdekat (default 1).
import { whatsappLink } from "../site";

export type CartItem = {
  slug: string;
  code: string;
  name: string;
  price: number;
  url: string;
  qty: number;
};

export const CART_KEY = "mc-cart-v1";
const CHANGE_EVENT = "mc-cart-change";
const MAX_QTY = 9999;

type Gtag = (...args: unknown[]) => void;
function track(event: string, items: CartItem[]) {
  const gtag = (window as unknown as { gtag?: Gtag }).gtag;
  if (typeof gtag !== "function" || items.length === 0) return;
  try {
    gtag("event", event, {
      currency: "IDR",
      value: items.reduce((sum, i) => sum + i.price * i.qty, 0),
      items: items.map((i) => ({
        item_id: i.code,
        item_name: i.name,
        price: i.price,
        quantity: i.qty,
        currency: "IDR",
        item_category: "Candles",
      })),
    });
  } catch {
    /* pelacakan tidak boleh mengganggu keranjang */
  }
}

const clampQty = (n: unknown) =>
  Math.min(MAX_QTY, Math.max(1, Math.floor(Number(n)) || 1));

function sanitize(raw: unknown): CartItem[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const items: CartItem[] = [];
  for (const r of raw) {
    if (!r || typeof r !== "object") continue;
    const o = r as Record<string, unknown>;
    if (typeof o.slug !== "string" || !o.slug || seen.has(o.slug)) continue;
    seen.add(o.slug);
    items.push({
      slug: o.slug,
      code: String(o.code ?? ""),
      name: String(o.name ?? o.slug),
      price: Math.max(0, Number(o.price) || 0),
      url: typeof o.url === "string" ? o.url : "/products",
      qty: clampQty(o.qty),
    });
  }
  return items;
}

// Cadangan di memori kalau localStorage diblokir (mode privat tertentu),
// supaya keranjang tetap jalan selama halaman terbuka.
let memory: CartItem[] | null = null;

export function getCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_KEY);
    memory = null;
    return raw ? sanitize(JSON.parse(raw)) : [];
  } catch {
    return memory ?? [];
  }
}
const read = getCart;

function write(items: CartItem[]) {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(items));
    memory = null;
  } catch {
    memory = items;
  }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
}

export const cartCount = (items: CartItem[] = read()) =>
  items.reduce((n, i) => n + i.qty, 0);

/** Total harga item berharga. Item tanpa harga (price 0) tidak dihitung. */
export const cartTotal = (items: CartItem[] = read()) =>
  items.reduce((sum, i) => sum + (i.price > 0 ? i.price * i.qty : 0), 0);

export function addToCart(item: Omit<CartItem, "qty">, qty = 1): void {
  const items = read();
  const add = clampQty(qty);
  const existing = items.find((i) => i.slug === item.slug);
  if (existing) existing.qty = clampQty(existing.qty + add);
  else items.push({ ...item, qty: add });
  write(items);
  track("add_to_cart", [{ ...item, qty: add }]);
}

export function setQty(slug: string, qty: number): void {
  const items = read();
  const item = items.find((i) => i.slug === slug);
  if (!item) return;
  item.qty = clampQty(qty);
  write(items);
}

export function removeFromCart(slug: string): void {
  const items = read();
  const gone = items.find((i) => i.slug === slug);
  if (!gone) return;
  write(items.filter((i) => i.slug !== slug));
  track("remove_from_cart", [gone]);
}

export function clearCart(): void {
  write([]);
}

export function onCartChange(fn: () => void): void {
  window.addEventListener(CHANGE_EVENT, fn);
  window.addEventListener("storage", (e) => {
    if (e.key === CART_KEY || e.key === null) fn();
  });
}

export const formatIDR = (price: number): string =>
  price > 0
    ? new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
      })
        .format(price)
        .replace(/ /g, " ")
    : "Tanya harga";

/** Satu pesan WhatsApp berisi semua item, format baris sama dengan orderMessage. */
export function checkoutMessage(items: CartItem[]): string {
  const lines = items.map((i) => `${i.name} (${i.code}) ${i.qty}`);
  const total = cartTotal(items);
  const unpriced = items.some((i) => i.price <= 0);
  let msg = `Halo saya ingin memesan \n${lines.join("\n")}`;
  if (total > 0) {
    msg += `\n\nTotal: ${formatIDR(total)}${
      unpriced ? " (belum termasuk produk tanya harga)" : ""
    }`;
  }
  return msg;
}

export const checkoutLink = (items: CartItem[]) =>
  whatsappLink(checkoutMessage(items));

export function trackCheckout(items: CartItem[]) {
  track("begin_checkout", items);
}

// ---------------------------------------------------------------- UI global

function syncBadge() {
  const count = cartCount();
  document.querySelectorAll<HTMLElement>("[data-cart-count]").forEach((el) => {
    el.textContent = count > 99 ? "99+" : String(count);
    el.hidden = count === 0;
  });
  document.querySelectorAll<HTMLElement>("[data-cart-link]").forEach((el) => {
    const base = el.dataset.cartLabel ?? "Keranjang";
    el.setAttribute("aria-label", count ? `${base} (${count})` : base);
  });
}

let toast: HTMLElement | null = null;
let toastTimer: number | undefined;

function showToast(message: string) {
  if (!toast) {
    toast = document.createElement("div");
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    toast.className =
      "pointer-events-none fixed inset-x-4 bottom-24 z-[60] mx-auto w-fit max-w-full rounded-full bg-gray-900 px-5 py-3 text-sm font-medium text-white shadow-lg transition-opacity duration-200 print:hidden";
    toast.style.opacity = "0";
    document.body.append(toast);
  }
  // Isi diganti setelah node ada di DOM supaya pembaca layar membacakannya.
  toast.textContent = "";
  window.setTimeout(() => {
    if (toast) toast.textContent = message;
  }, 20);
  toast.style.opacity = "1";
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    if (toast) toast.style.opacity = "0";
  }, 2500);
}

function init() {
  const w = window as unknown as { __mcCartInit?: boolean };
  if (w.__mcCartInit) return;
  w.__mcCartInit = true;

  syncBadge();
  onCartChange(syncBadge);

  document.addEventListener("click", (e) => {
    const btn = (e.target as Element).closest<HTMLElement>("[data-cart-add]");
    if (!btn) return;
    const { slug, code, name, price, url } = btn.dataset;
    if (!slug) return;
    const qtyInput = btn
      .closest("[data-product]")
      ?.querySelector<HTMLInputElement>("input[data-cart-qty]");
    addToCart(
      {
        slug,
        code: code ?? "",
        name: name ?? slug,
        price: Math.max(0, Number(price) || 0),
        url: url ?? "/products",
      },
      qtyInput ? Number.parseInt(qtyInput.value, 10) || 1 : 1
    );
    showToast("Ditambahkan ke keranjang");
  });
}

if (typeof document !== "undefined") init();
