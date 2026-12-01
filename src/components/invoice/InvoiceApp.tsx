// Port dari pages/invoice.tsx (MUI diganti elemen biasa + Tailwind). Dipasang
// sebagai island `client:only="react"`, satu-satunya tempat React dimuat.
// Perilaku sama: isi formulir, hitung subtotal/diskon/ongkir, cetak invoice
// (formulir disembunyikan saat cetak, yang tercetak adalah lembar invoice).
import { useState } from "react";

type Item = { description: string; quantity: number; price: number };
type InvoiceData = {
  invoiceNumber: string;
  date: string;
  dueDate: string;
  customerName: string;
  customerAddress: string;
  items: Item[];
  shippingCost: number;
  discount: number;
  discountType: "percentage" | "fixed";
  notes: string;
};

const idr = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});
const formatIDR = (n: number) => idr.format(n).replace(/ /g, " ");
const num = (value: string) => {
  const n = Number.parseFloat(value);
  return Number.isFinite(n) ? n : 0;
};
/** Angka 0 ditampilkan kosong supaya kolom bisa diketik dari awal. */
const show = (n: number) => (n === 0 ? "" : n);

const field =
  "w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200";
const label = "mb-1 block text-xs font-medium text-gray-600";

export default function InvoiceApp() {
  const [data, setData] = useState<InvoiceData>({
    invoiceNumber: "",
    date: new Date().toISOString().split("T")[0],
    dueDate: "",
    customerName: "",
    customerAddress: "",
    items: [{ description: "", quantity: 1, price: 0 }],
    shippingCost: 0,
    discount: 0,
    discountType: "percentage",
    notes: "",
  });

  const set = <K extends keyof InvoiceData>(key: K, value: InvoiceData[K]) =>
    setData((d) => ({ ...d, [key]: value }));
  const setItem = (index: number, patch: Partial<Item>) =>
    setData((d) => ({
      ...d,
      items: d.items.map((it, i) => (i === index ? { ...it, ...patch } : it)),
    }));

  const subtotal = data.items.reduce((sum, i) => sum + i.quantity * i.price, 0);
  const discount =
    data.discountType === "percentage"
      ? (subtotal * data.discount) / 100
      : data.discount;
  const total = subtotal - discount + data.shippingCost;

  return (
    <>
      <div className="mx-auto max-w-5xl px-4 py-8 print:hidden">
        <div className="rounded-lg bg-white p-6 shadow-lg md:p-8">
          <div className="mb-8 grid grid-cols-2 gap-6">
            <div>
              <h1 className="mb-3 text-3xl font-semibold">Invoice</h1>
              <label className={label} htmlFor="inv-number">
                Invoice #
              </label>
              <input
                id="inv-number"
                className={field}
                value={data.invoiceNumber}
                onChange={(e) => set("invoiceNumber", e.target.value)}
              />
            </div>
            <div className="space-y-3">
              <div>
                <label className={label} htmlFor="inv-date">
                  Date
                </label>
                <input
                  id="inv-date"
                  type="date"
                  className={field}
                  value={data.date}
                  onChange={(e) => set("date", e.target.value)}
                />
              </div>
              <div>
                <label className={label} htmlFor="inv-due">
                  Due Date
                </label>
                <input
                  id="inv-due"
                  type="date"
                  className={field}
                  value={data.dueDate}
                  onChange={(e) => set("dueDate", e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="mb-8 grid gap-4 md:w-1/2">
            <div>
              <label className={label} htmlFor="inv-name">
                Customer Name
              </label>
              <input
                id="inv-name"
                className={field}
                value={data.customerName}
                onChange={(e) => set("customerName", e.target.value)}
              />
            </div>
            <div>
              <label className={label} htmlFor="inv-address">
                Customer Address
              </label>
              <textarea
                id="inv-address"
                rows={3}
                className={field}
                value={data.customerAddress}
                onChange={(e) => set("customerAddress", e.target.value)}
              />
            </div>
          </div>

          <div className="mb-4 overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b text-sm">
                  <th className="py-3 text-start">Deskripsi</th>
                  <th className="py-3 text-end">Jumlah</th>
                  <th className="py-3 text-end">Harga (IDR)</th>
                  <th className="py-3 text-end">Total</th>
                  <th className="py-3">
                    <span className="sr-only">Hapus</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((item, index) => (
                  <tr key={index} className="border-b">
                    <td className="py-2 pe-2">
                      <input
                        aria-label="Deskripsi"
                        className={field}
                        value={item.description}
                        onChange={(e) =>
                          setItem(index, { description: e.target.value })
                        }
                      />
                    </td>
                    <td className="py-2 text-end">
                      <input
                        aria-label="Jumlah"
                        type="number"
                        min={1}
                        className={`${field} w-24`}
                        value={show(item.quantity)}
                        onChange={(e) =>
                          setItem(index, { quantity: num(e.target.value) })
                        }
                      />
                    </td>
                    <td className="py-2 ps-2 text-end">
                      <input
                        aria-label="Harga (IDR)"
                        type="number"
                        min={0}
                        className={`${field} w-36`}
                        value={show(item.price)}
                        onChange={(e) =>
                          setItem(index, { price: num(e.target.value) })
                        }
                      />
                    </td>
                    <td className="whitespace-nowrap px-2 py-2 text-end">
                      {formatIDR(item.quantity * item.price)}
                    </td>
                    <td className="py-2 text-end">
                      <button
                        type="button"
                        aria-label="Hapus item"
                        className="rounded p-1 text-red-600 hover:bg-red-50"
                        onClick={() =>
                          set(
                            "items",
                            data.items.filter((_, i) => i !== index)
                          )
                        }
                      >
                        <svg
                          className="h-5 w-5"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          aria-hidden="true"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                          />
                        </svg>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <button
            type="button"
            className="mb-8 rounded-md px-3 py-2 text-sm font-medium text-blue-700 hover:bg-blue-50"
            onClick={() =>
              set("items", [
                ...data.items,
                { description: "", quantity: 1, price: 0 },
              ])
            }
          >
            + Add Item
          </button>

          <div className="mb-8 flex justify-end">
            <div className="w-full max-w-xs space-y-4">
              <div className="flex justify-between">
                <span>Subtotal:</span>
                <span>{formatIDR(subtotal)}</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className={label} htmlFor="inv-discount">
                    Discount
                  </label>
                  <input
                    id="inv-discount"
                    type="number"
                    min={0}
                    className={field}
                    value={show(data.discount)}
                    onChange={(e) => set("discount", num(e.target.value))}
                  />
                </div>
                <div>
                  <label className={label} htmlFor="inv-discount-type">
                    &nbsp;
                  </label>
                  <select
                    id="inv-discount-type"
                    aria-label="Discount type"
                    className={field}
                    value={data.discountType}
                    onChange={(e) =>
                      set(
                        "discountType",
                        e.target.value as InvoiceData["discountType"]
                      )
                    }
                  >
                    <option value="percentage">%</option>
                    <option value="fixed">IDR</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-between">
                <span>Discount:</span>
                <span>-{formatIDR(discount)}</span>
              </div>
              <div>
                <label className={label} htmlFor="inv-shipping">
                  Ongkir
                </label>
                <input
                  id="inv-shipping"
                  type="number"
                  min={0}
                  className={field}
                  value={show(data.shippingCost)}
                  onChange={(e) => set("shippingCost", num(e.target.value))}
                />
              </div>
              <div className="flex justify-between border-t pt-4 text-lg font-semibold">
                <span>Total:</span>
                <span>{formatIDR(total)}</span>
              </div>
            </div>
          </div>

          <div className="mb-8">
            <label className={label} htmlFor="inv-notes">
              Notes
            </label>
            <textarea
              id="inv-notes"
              rows={3}
              className={field}
              value={data.notes}
              onChange={(e) => set("notes", e.target.value)}
            />
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              className="rounded-md bg-gray-600 px-5 py-2.5 font-medium text-white hover:bg-gray-700"
              onClick={() => window.print()}
            >
              Print Invoice
            </button>
          </div>
        </div>
      </div>

      {/* Lembar yang tercetak */}
      <div className="mx-auto hidden max-w-3xl border border-gray-300 bg-white p-5 font-[Arial,sans-serif] text-sm leading-relaxed text-gray-700 print:block">
        <h1 className="mb-5 text-center text-2xl font-bold">Invoice</h1>
        <div className="mb-5 flex justify-between">
          <div className="w-[48%] space-y-1">
            <p>
              <strong>Invoice #:</strong> {data.invoiceNumber}
            </p>
            <p>
              <strong>Date:</strong> {data.date}
            </p>
            <p>
              <strong>Due Date:</strong> {data.dueDate}
            </p>
          </div>
          <div className="w-[48%] space-y-1">
            <p>
              <strong>Customer Name:</strong> {data.customerName}
            </p>
            <p className="whitespace-pre-line">
              <strong>Customer Address:</strong> {data.customerAddress}
            </p>
          </div>
        </div>
        <table className="mb-5 w-full border-collapse">
          <thead>
            <tr>
              {["Deskripsi", "Jumlah", "Harga (IDR)", "Total"].map((h) => (
                <th
                  key={h}
                  className="border border-gray-300 bg-gray-100 p-2 text-start"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.items.map((item, i) => (
              <tr key={i}>
                <td className="border border-gray-300 p-2">
                  {item.description}
                </td>
                <td className="border border-gray-300 p-2">{item.quantity}</td>
                <td className="border border-gray-300 p-2">
                  {formatIDR(item.price)}
                </td>
                <td className="border border-gray-300 p-2">
                  {formatIDR(item.price * item.quantity)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-5 space-y-1">
          <div className="flex justify-between">
            <strong>Subtotal:</strong>
            <span>{formatIDR(subtotal)}</span>
          </div>
          <div className="flex justify-between">
            <strong>Discount:</strong>
            <span>
              -
              {data.discountType === "percentage"
                ? `${data.discount.toLocaleString("id-ID")}%`
                : formatIDR(data.discount)}
            </span>
          </div>
          <div className="flex justify-between">
            <strong>Shipping Cost:</strong>
            <span>{formatIDR(data.shippingCost)}</span>
          </div>
          <div className="flex justify-between">
            <strong>Total:</strong>
            <strong>{formatIDR(total)}</strong>
          </div>
        </div>
        <div className="mt-5 text-xs text-gray-500">
          <p>
            <strong>Notes:</strong>
          </p>
          <p className="whitespace-pre-line">{data.notes}</p>
        </div>
      </div>
    </>
  );
}
