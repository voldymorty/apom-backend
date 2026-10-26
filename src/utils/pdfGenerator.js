// const fs = require("fs");
// const PDFDocument = require("pdfkit");

// /**
//  * Helper to format numbers with commas
//  */
// function formatNumber(num) {
//   return parseFloat(num || 0).toLocaleString("en-IN", {
//     minimumFractionDigits: 2,
//     maximumFractionDigits: 2,
//   });
// }

// /**
//  * ─────────────────────────────────────────────────────────────────────────────
//  * 1. PROCUREMENT RECEIPT (PHYSICAL QUANTITIES & GRADES ONLY - ZERO PRICING)
//  * ─────────────────────────────────────────────────────────────────────────────
//  */
// function generateProcurementReceiptPDF(task, items, outputPath) {
//   return new Promise((resolve, reject) => {
//     try {
//       const doc = new PDFDocument({ margin: 40, size: "A4" });
//       const stream = fs.createWriteStream(outputPath);
//       doc.pipe(stream);

//       // ── Header ──
//       doc.fontSize(20).font("Helvetica-Bold").text("APOM LOGISTICS", { align: "left" });
//       doc.fontSize(10).font("Helvetica").fillColor("#666666").text("Agricultural Procurement & Operations Management");
//       doc.moveDown(0.5);

//       // Title Banner
//       doc.rect(40, doc.y, 515, 26).fill("#2E7D32");
//       doc.fillColor("#FFFFFF").font("Helvetica-Bold").fontSize(12).text("OFFICIAL PROCUREMENT RECEIPT", 45, doc.y - 20, { align: "center" });
//       doc.moveDown(1.5);

//       // ── Receipt Metadata ──
//       doc.fillColor("#000000").fontSize(9).font("Helvetica");
//       const startY = doc.y;

//       // Left column: Order info
//       doc.text(`Receipt Ref: PRO-${task.delivery_number}`, 40, startY);
//       doc.text(`Task Number: ${task.delivery_number}`, 40, startY + 14);
//       doc.text(`Finalized At: ${new Date(task.procurement_finalized_at || Date.now()).toLocaleString("en-IN")}`, 40, startY + 28);
//       doc.text(`Holding Status: ${task.holding_status === "released" ? "RELEASED TO INVENTORY" : "PRODUCT HOLDING STAGE"}`, 40, startY + 42);

//       // Right column: Farmer Info
//       const farmerName = task.farmer?.full_name || task.pickup_contact_name || "N/A";
//       const farmerMobile = task.farmer?.user?.mobile_number || task.pickup_contact_number || "N/A";
//       const pickupAddress = task.pickup_address || "N/A";

//       doc.text(`Farmer: ${farmerName}`, 320, startY);
//       doc.text(`Mobile: ${farmerMobile}`, 320, startY + 14);
//       doc.text(`Pickup Location: ${pickupAddress.substring(0, 35)}`, 320, startY + 28);
//       doc.text(`Procurement State: LOCKED & FINALIZED`, 320, startY + 42);

//       doc.moveDown(4);

//       // ── Notice ──
//       doc.rect(40, doc.y, 515, 20).fill("#F4F4F4");
//       doc.fillColor("#333333").fontSize(8).font("Helvetica-Oblique").text(
//         "Note: This receipt records physical collected quantities, grades, and warehouse inspection. It contains no financial or payment details.",
//         45,
//         doc.y - 15
//       );
//       doc.moveDown(1.5);

//       // ── Items Table Header ──
//       const tableTop = doc.y;
//       doc.rect(40, tableTop, 515, 20).fill("#1F2937");
//       doc.fillColor("#FFFFFF").font("Helvetica-Bold").fontSize(8);
//       doc.text("#", 45, tableTop + 5);
//       doc.text("Product", 65, tableTop + 5);
//       doc.text("Requested", 185, tableTop + 5);
//       doc.text("Collected", 245, tableTop + 5);
//       doc.text("Wastage", 305, tableTop + 5);
//       doc.text("Accepted", 365, tableTop + 5);
//       doc.text("Grade Classification", 425, tableTop + 5);

//       let currentY = tableTop + 22;
//       doc.font("Helvetica").fontSize(8).fillColor("#111827");

//       let totalReq = 0;
//       let totalCol = 0;
//       let totalWas = 0;
//       let totalAcc = 0;

//       items.forEach((item, index) => {
//         const prodName = item.product?.product_name || `Product #${item.product_id}`;
//         const reqQty = parseFloat(item.requested_quantity_kg || 0);
//         const colQty = parseFloat(item.collected_quantity_kg || 0);
//         const wasQty = parseFloat(item.wastage_quantity_kg || 0);
//         const accQty = parseFloat(item.accepted_quantity_kg || 0);

//         totalReq += reqQty;
//         totalCol += colQty;
//         totalWas += wasQty;
//         totalAcc += accQty;

//         // Parse grade splits string
//         let gradesText = "—";
//         let rawGb = item.grade_breakdown;
//         while (typeof rawGb === "string") {
//           try {
//             const parsed = JSON.parse(rawGb);
//             if (parsed === rawGb) break;
//             rawGb = parsed;
//           } catch (e) {
//             break;
//           }
//         }
//         if (Array.isArray(rawGb) && rawGb.length > 0) {
//           gradesText = rawGb.map((g) => `Grade ${g.grade}: ${g.quantity_kg}kg`).join(", ");
//         }

//         doc.rect(40, currentY - 2, 515, 18).fill(index % 2 === 0 ? "#FAFAFA" : "#FFFFFF");
//         doc.fillColor("#111827");
//         doc.text(String(index + 1), 45, currentY);
//         doc.text(prodName, 65, currentY, { width: 115, lineBreak: false });
//         doc.text(`${reqQty.toFixed(2)} kg`, 185, currentY);
//         doc.text(`${colQty.toFixed(2)} kg`, 245, currentY);
//         doc.text(`${wasQty.toFixed(2)} kg`, 305, currentY);
//         doc.text(`${accQty.toFixed(2)} kg`, 365, currentY);
//         doc.text(gradesText, 425, currentY, { width: 125, lineBreak: false });

//         currentY += 18;
//       });

//       // Total row
//       doc.rect(40, currentY - 2, 515, 18).fill("#E5E7EB");
//       doc.font("Helvetica-Bold").fillColor("#111827");
//       doc.text("TOTALS", 65, currentY);
//       doc.text(`${totalReq.toFixed(2)} kg`, 185, currentY);
//       doc.text(`${totalCol.toFixed(2)} kg`, 245, currentY);
//       doc.text(`${totalWas.toFixed(2)} kg`, 305, currentY);
//       doc.text(`${totalAcc.toFixed(2)} kg`, 365, currentY);

//       currentY += 30;

//       // Remarks & Signatures
//       if (task.procurement_remarks) {
//         doc.font("Helvetica-Bold").fontSize(8).fillColor("#374151").text("Inspection Remarks:", 40, currentY);
//         doc.font("Helvetica").fontSize(8).fillColor("#4B5563").text(task.procurement_remarks, 40, currentY + 12);
//         currentY += 35;
//       }

//       doc.moveDown(2);
//       doc.fontSize(8).font("Helvetica-Oblique").fillColor("#9CA3AF").text("This document is permanently locked and digitally authorized by APOM Inspection Operations.", 40, 750, { align: "center" });

//       doc.end();
//       stream.on("finish", () => resolve(outputPath));
//       stream.on("error", (err) => reject(err));
//     } catch (err) {
//       reject(err);
//     }
//   });
// }

// /**
//  * ─────────────────────────────────────────────────────────────────────────────
//  * 2. PAYMENT RECEIPT (FINANCIAL SETTLEMENT - PRICING, PAYABLE & PROOF)
//  * ─────────────────────────────────────────────────────────────────────────────
//  */
// function generatePaymentReceiptPDF(task, settlementItems, proofFilePath, outputPath) {
//   return new Promise((resolve, reject) => {
//     try {
//       const doc = new PDFDocument({ margin: 40, size: "A4" });
//       const stream = fs.createWriteStream(outputPath);
//       doc.pipe(stream);

//       // ── Header ──
//       doc.fontSize(20).font("Helvetica-Bold").text("APOM LOGISTICS", { align: "left" });
//       doc.fontSize(10).font("Helvetica").fillColor("#666666").text("Farmer Settlement & Disbursement Division");
//       doc.moveDown(0.5);

//       // Title Banner
//       doc.rect(40, doc.y, 515, 26).fill("#1E40AF");
//       doc.fillColor("#FFFFFF").font("Helvetica-Bold").fontSize(12).text("FARMER PAYMENT SETTLEMENT RECEIPT", 45, doc.y - 20, { align: "center" });
//       doc.moveDown(1.5);

//       // ── Receipt Metadata ──
//       doc.fillColor("#000000").fontSize(9).font("Helvetica");
//       const startY = doc.y;

//       doc.text(`Receipt Ref: PAY-${task.delivery_number}`, 40, startY);
//       doc.text(`Procurement Task: ${task.delivery_number}`, 40, startY + 14);
//       doc.text(`Payment Date: ${new Date(task.payment_finalized_at || Date.now()).toLocaleString("en-IN")}`, 40, startY + 28);
//       doc.text(`Payment Status: FULLY PAID (LOCKED)`, 40, startY + 42);

//       const farmerName = task.farmer?.full_name || task.pickup_contact_name || "N/A";
//       const farmerMobile = task.farmer?.user?.mobile_number || task.pickup_contact_number || "N/A";
//       const paymentMethod = (task.payment_method || "bank_transfer").toUpperCase().replace("_", " ");
//       const txnId = task.transaction_id || "N/A";

//       doc.text(`Farmer: ${farmerName}`, 320, startY);
//       doc.text(`Mobile: ${farmerMobile}`, 320, startY + 14);
//       doc.text(`Payment Mode: ${paymentMethod}`, 320, startY + 28);
//       doc.text(`Transaction Reference: ${txnId}`, 320, startY + 42);

//       doc.moveDown(4);

//       // ── Financial Breakdown Table Header ──
//       const tableTop = doc.y;
//       doc.rect(40, tableTop, 515, 20).fill("#1F2937");
//       doc.fillColor("#FFFFFF").font("Helvetica-Bold").fontSize(8);
//       doc.text("#", 45, tableTop + 5);
//       doc.text("Product", 65, tableTop + 5);
//       doc.text("Grade", 215, tableTop + 5);
//       doc.text("Settled Quantity", 275, tableTop + 5);
//       doc.text("Price / kg (Rs)", 375, tableTop + 5);
//       doc.text("Total Amount (Rs)", 465, tableTop + 5);

//       let currentY = tableTop + 22;
//       doc.font("Helvetica").fontSize(8).fillColor("#111827");

//       let totalSettledQty = 0;
//       let grandTotalAmount = 0;

//       settlementItems.forEach((s, index) => {
//         const prodName = s.product?.product_name || `Product #${s.product_id}`;
//         const qty = parseFloat(s.settled_quantity_kg || 0);
//         const rate = parseFloat(s.price_per_kg || 0);
//         const amt = parseFloat(s.total_amount || 0);

//         totalSettledQty += qty;
//         grandTotalAmount += amt;

//         doc.rect(40, currentY - 2, 515, 18).fill(index % 2 === 0 ? "#FAFAFA" : "#FFFFFF");
//         doc.fillColor("#111827");
//         doc.text(String(index + 1), 45, currentY);
//         doc.text(prodName, 65, currentY, { width: 140, lineBreak: false });
//         doc.text(`Grade ${s.grade}`, 215, currentY);
//         doc.text(`${qty.toFixed(2)} kg`, 275, currentY);
//         doc.text(`Rs. ${formatNumber(rate)}`, 375, currentY);
//         doc.text(`Rs. ${formatNumber(amt)}`, 465, currentY);

//         currentY += 18;
//       });

//       // Total Row
//       doc.rect(40, currentY - 2, 515, 22).fill("#E0E7FF");
//       doc.font("Helvetica-Bold").fillColor("#1E3A8A").fontSize(9);
//       doc.text("TOTAL PAYABLE DISBURSED", 65, currentY + 2);
//       doc.text(`${totalSettledQty.toFixed(2)} kg`, 275, currentY + 2);
//       doc.text(`Rs. ${formatNumber(grandTotalAmount)}`, 465, currentY + 2);

//       currentY += 35;

//       // ── Transaction Proof Attachment Section ──
//       doc.fontSize(9).font("Helvetica-Bold").fillColor("#374151").text("Verified Transaction Proof:", 40, currentY);
//       currentY += 15;

//       if (proofFilePath && fs.existsSync(proofFilePath)) {
//         try {
//           doc.image(proofFilePath, 40, currentY, { fit: [200, 140], align: "left" });
//           doc.fontSize(8).font("Helvetica").fillColor("#6B7280").text(`Attached Reference: ${txnId}`, 255, currentY);
//           doc.text(`Disbursed via: ${paymentMethod}`, 255, currentY + 14);
//           doc.text(`Status: Verified & Confirmed in Bank`, 255, currentY + 28);
//         } catch (imgErr) {
//           doc.fontSize(8).font("Helvetica").fillColor("#EF4444").text(`[Proof image on file: ${txnId}]`, 40, currentY);
//         }
//       } else {
//         doc.fontSize(8).font("Helvetica").fillColor("#6B7280").text(`Transaction ID verified on file: ${txnId}`, 40, currentY);
//       }

//       doc.fontSize(8).font("Helvetica-Oblique").fillColor("#9CA3AF").text("This payment receipt is permanently locked against ordinary editing and represents a fully settled procurement.", 40, 750, { align: "center" });

//       doc.end();
//       stream.on("finish", () => resolve(outputPath));
//       stream.on("error", (err) => reject(err));
//     } catch (err) {
//       reject(err);
//     }
//   });
// }

// module.exports = {
//   generateProcurementReceiptPDF,
//   generatePaymentReceiptPDF,
// };


const fs = require("fs");
const path = require("path");
const PDFDocument = require("pdfkit");

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * ASSET & FONT RESOLUTION
 * ─────────────────────────────────────────────────────────────────────────────
 */

/**
 * Locate the APOM logo from known paths or fallback
 */
function findLogoPath() {
  const candidatePaths = [
    path.join(__dirname, "../assets/APOM logo.png"),
    path.resolve(__dirname, "../../../apom-admin/public/APOM logo.png"),
    path.resolve(process.cwd(), "src/assets/APOM logo.png"),
    path.resolve(process.cwd(), "public/APOM logo.png"),
    path.resolve(__dirname, "../../apom-admin/public/APOM logo.png"),
  ];

  for (const p of candidatePaths) {
    if (fs.existsSync(p)) {
      return p;
    }
  }
  return null;
}

/**
 * Register custom typography (Inter + Caveat) if available, with graceful
 * fallback to standard PDFKit fonts (Helvetica, Helvetica-Bold, Helvetica-Oblique)
 */
function registerDocumentFonts(doc) {
  const candidateFontDirs = [
    path.join(__dirname, "../assets/fonts"),
    path.resolve(process.cwd(), "src/assets/fonts"),
    path.resolve(__dirname, "../../assets/fonts"),
  ];

  let fontDir = null;
  for (const dir of candidateFontDirs) {
    if (fs.existsSync(path.join(dir, "Inter-Regular.ttf"))) {
      fontDir = dir;
      break;
    }
  }

  const fonts = {
    regular: "Helvetica",
    semiBold: "Helvetica-Bold",
    bold: "Helvetica-Bold",
    italic: "Helvetica-Oblique",
    script: "Helvetica-Oblique",
    hasRupee: false,
  };

  if (fontDir) {
    try {
      const regPath = path.join(fontDir, "Inter-Regular.ttf");
      const semiPath = path.join(fontDir, "Inter-SemiBold.ttf");
      const boldPath = path.join(fontDir, "Inter-Bold.ttf");
      const caveatPath = path.join(fontDir, "Caveat-SemiBold.ttf");

      if (fs.existsSync(regPath)) {
        doc.registerFont("Inter-Regular", regPath);
        fonts.regular = "Inter-Regular";
        fonts.hasRupee = true;
      }
      if (fs.existsSync(semiPath)) {
        doc.registerFont("Inter-SemiBold", semiPath);
        fonts.semiBold = "Inter-SemiBold";
      } else if (fs.existsSync(boldPath)) {
        doc.registerFont("Inter-SemiBold", boldPath);
        fonts.semiBold = "Inter-Bold";
      }
      if (fs.existsSync(boldPath)) {
        doc.registerFont("Inter-Bold", boldPath);
        fonts.bold = "Inter-Bold";
      }
      if (fs.existsSync(caveatPath)) {
        doc.registerFont("Caveat-Script", caveatPath);
        fonts.script = "Caveat-Script";
      }
    } catch (fontErr) {
      console.warn("Could not register custom fonts, falling back to Helvetica:", fontErr.message);
    }
  }

  return fonts;
}

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * NUMBER & CURRENCY FORMATTERS
 * ─────────────────────────────────────────────────────────────────────────────
 */

/**
 * Format numbers with Indian comma grouping
 */
function formatNumber(num, decimals = 2) {
  const val = parseFloat(num) || 0;
  return val.toLocaleString("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/**
 * Format currency with ₹ (or Rs. fallback)
 */
function formatCurrency(amount, fonts) {
  const symbol = fonts && fonts.hasRupee ? "₹" : "Rs. ";
  return `${symbol}${formatNumber(amount, 2)}`;
}

/**
 * Convert numbers to Indian Currency Words (e.g. INR One Lakh Thirty-Five Thousand ...)
 */
function numberToWordsINR(amount) {
  const num = Math.round(Number(amount) * 100) / 100;
  if (isNaN(num) || num === 0) return "INR Zero Only";

  const ones = [
    "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten",
    "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"
  ];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

  function convertBelowHundred(n) {
    if (n < 20) return ones[n];
    const u = n % 10;
    return tens[Math.floor(n / 10)] + (u ? "-" + ones[u] : "");
  }

  function convertBelowThousand(n) {
    let str = "";
    const h = Math.floor(n / 100);
    const r = n % 100;
    if (h > 0) str += ones[h] + " Hundred";
    if (r > 0) {
      if (str) str += " and ";
      str += convertBelowHundred(r);
    }
    return str;
  }

  const integerPart = Math.floor(Math.abs(num));
  const decimalPart = Math.round((Math.abs(num) - integerPart) * 100);

  let remaining = integerPart;
  const parts = [];

  const crore = Math.floor(remaining / 10000000);
  remaining %= 10000000;
  if (crore > 0) {
    parts.push((crore >= 100 ? convertBelowThousand(crore) : convertBelowHundred(crore)) + " Crore");
  }

  const lakh = Math.floor(remaining / 100000);
  remaining %= 100000;
  if (lakh > 0) {
    parts.push(convertBelowHundred(lakh) + " Lakh");
  }

  const thousand = Math.floor(remaining / 1000);
  remaining %= 1000;
  if (thousand > 0) {
    parts.push(convertBelowHundred(thousand) + " Thousand");
  }

  if (remaining > 0) {
    parts.push(convertBelowThousand(remaining));
  }

  let words = parts.join(" ").trim();
  if (!words) words = "Zero";

  let result = "INR " + words;
  if (decimalPart > 0) {
    result += " and " + convertBelowHundred(decimalPart) + " Paise";
  }
  return result + " Only.";
}

/**
 * Format date in clean Indian business style (e.g. 16 Jun 2023 or 16 Jun 2023, 10:30 AM)
 */
function formatDate(dateInput, includeTime = false) {
  if (!dateInput) return "N/A";
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return String(dateInput);

  const day = d.getDate();
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const month = months[d.getMonth()];
  const year = d.getFullYear();

  if (!includeTime) {
    return `${day} ${month} ${year}`;
  }

  let hours = d.getHours();
  const minutes = d.getMinutes().toString().padStart(2, "0");
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12 || 12;
  return `${day} ${month} ${year}, ${hours}:${minutes} ${ampm}`;
}

/**
 * Parse grade breakdown JSON or array
 */
function parseGradeBreakdown(gradeData) {
  if (!gradeData) return [];
  let current = gradeData;
  while (typeof current === "string") {
    try {
      const parsed = JSON.parse(current);
      if (parsed === current) break;
      current = parsed;
    } catch (e) {
      break;
    }
  }
  return Array.isArray(current) ? current : [];
}

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * COMMON DOCUMENT LAYOUT CONSTANTS & HELPERS
 * ─────────────────────────────────────────────────────────────────────────────
 */

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 40;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2; // 515.28
const FOOTER_Y = 806;
const MAX_CONTENT_Y = 740; // Max Y coordinate before forcing a page break

/**
 * Render Header matching the reference design:
 * Row 1: Logo + Company Title (Left), Document Title (Right)
 * Row 2: Company Details (Left), Receipt Metadata (Right)
 */
function renderDocumentHeader(doc, { title, accentColor, metadata, fonts }) {
  const startY = 36;
  const logoPath = findLogoPath();
  let leftTextX = MARGIN;

  // ── Row 1: Logo + Company Name & Document Title ──
  if (logoPath) {
    try {
      doc.image(logoPath, MARGIN, startY, { fit: [42, 36], align: "left" });
      leftTextX = MARGIN + 48;
    } catch (e) {
      console.warn("Could not draw logo:", e.message);
      leftTextX = MARGIN;
    }
  }

  // Company Name
  doc
    .font(fonts.bold)
    .fontSize(14)
    .fillColor("#111827")
    .text("Agriculture Product Open Market", leftTextX, startY + 8, {
      width: 280,
      lineBreak: false,
    });

  // Document Title (Right)
  doc
    .font(fonts.bold)
    .fontSize(16)
    .fillColor(accentColor)
    .text(title.toUpperCase(), 330, startY + 6, {
      width: CONTENT_WIDTH - (330 - MARGIN),
      align: "right",
      characterSpacing: 0.5,
    });

  // ── Row 2: Company Details (Left) & Metadata (Right) ──
  const detailsY = startY + 44;

  // Company Details (Left)
  doc
    .font(fonts.regular)
    .fontSize(8.5)
    .fillColor("#4B5563")
    .text("# 290, 2nd Floor, Andrahalli Main Road, Gruhalakshmi Layout,", MARGIN, detailsY, { width: 265, lineBreak: false })
    .text("Bangalore - 560073, Karnataka", MARGIN, detailsY + 12, { width: 265, lineBreak: false })
    .text("Mobile: +91 9019814347 | Email: apomlogistics1@gmail.com", MARGIN, detailsY + 24, { width: 265, lineBreak: false });

  // Receipt Metadata (Right)
  // Generous column widths so statuses like "PRODUCT HOLDING STAGE" fit cleanly
  let metaY = detailsY;
  metadata.forEach((item) => {
    doc
      .font(fonts.bold)
      .fontSize(8.5)
      .fillColor("#111827")
      .text(`${item.label}:`, 305, metaY, { width: 95, align: "right", lineBreak: false });

    doc
      .font(fonts.regular)
      .fontSize(8.5)
      .fillColor("#374151")
      .text(item.value, 405, metaY, { width: 150, align: "left" });

    const valHeight = doc.heightOfString(item.value, { width: 150 });
    metaY += Math.max(12.5, valHeight + 1.5);
  });

  const headerBottomY = Math.max(detailsY + 40, metaY + 4);

  // Separator Line
  doc
    .strokeColor("#111827")
    .lineWidth(1)
    .moveTo(MARGIN, headerBottomY)
    .lineTo(MARGIN + CONTENT_WIDTH, headerBottomY)
    .stroke();

  return headerBottomY + 10;
}

/**
 * Render Farmer Details block
 */
function renderFarmerDetails(doc, { farmerName, mobile, address, extraRows, fonts, startY }) {
  doc
    .font(fonts.bold)
    .fontSize(8.5)
    .fillColor("#6B7280")
    .text("FARMER DETAILS:", MARGIN, startY, { characterSpacing: 0.5, lineBreak: false });

  const contentY = startY + 13;

  // Left Column: Farmer Name, Phone, Address
  doc
    .font(fonts.bold)
    .fontSize(11)
    .fillColor("#111827")
    .text(farmerName || "N/A", MARGIN, contentY, { width: 280, lineBreak: false });

  doc
    .font(fonts.regular)
    .fontSize(8.5)
    .fillColor("#374151")
    .text(`Ph: ${mobile || "N/A"}`, MARGIN, contentY + 14, { width: 280, lineBreak: false });

  doc
    .font(fonts.bold)
    .fontSize(8.5)
    .fillColor("#111827")
    .text("Address: ", MARGIN, contentY + 26, { continued: true });

  doc
    .font(fonts.regular)
    .fillColor("#374151")
    .text(address || "N/A", { width: 280, lineGap: 1.5 });

  const leftHeight = Math.max(46, doc.y - startY);

  // Right Column: Additional attributes
  let rightY = contentY;
  if (extraRows && Array.isArray(extraRows)) {
    extraRows.forEach((row) => {
      doc
        .font(fonts.bold)
        .fontSize(8.5)
        .fillColor("#6B7280")
        .text(`${row.label}:`, 320, rightY, { width: 100, align: "left", lineBreak: false });

      doc
        .font(fonts.semiBold)
        .fontSize(8.5)
        .fillColor("#111827")
        .text(row.value, 425, rightY, { width: 130, align: "left" });

      const valH = doc.heightOfString(row.value, { width: 130 });
      rightY += Math.max(13, valH + 1.5);
    });
  }

  const finalHeight = Math.max(leftHeight, rightY - startY);
  return startY + finalHeight + 8;
}

/**
 * Draw all page footers at the end using bufferedPageRange
 */
function renderAllFooters(doc, { docNote, fonts }) {
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);

    // Prevent PDFKit from auto-page-breaking while drawing footers
    const origBottomMargin = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;

    // Subtle divider
    doc
      .strokeColor("#E5E7EB")
      .lineWidth(0.5)
      .moveTo(MARGIN, FOOTER_Y)
      .lineTo(MARGIN + CONTENT_WIDTH, FOOTER_Y)
      .stroke();

    // Page Number (Left)
    doc
      .font(fonts.regular)
      .fontSize(8)
      .fillColor("#6B7280")
      .text(`Page ${i + 1} of ${range.count}`, MARGIN, FOOTER_Y + 6, {
        width: 100,
        align: "left",
        lineBreak: false,
      });

    // Official note (Right)
    doc
      .font(fonts.regular)
      .fontSize(8)
      .fillColor("#6B7280")
      .text(docNote, 140, FOOTER_Y + 6, {
        width: CONTENT_WIDTH - 100,
        align: "right",
        lineBreak: false,
      });

    doc.page.margins.bottom = origBottomMargin;
  }
}

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * 1. PROCUREMENT RECEIPT (PHYSICAL QUANTITIES & GRADES ONLY - ZERO PRICING)
 * ─────────────────────────────────────────────────────────────────────────────
 */
function generateProcurementReceiptPDF(task, items, outputPath) {
  return new Promise((resolve, reject) => {
    try {
      const targetDir = path.dirname(outputPath);
      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
      }

      const doc = new PDFDocument({ margin: MARGIN, size: "A4", bufferPages: true });
      const stream = fs.createWriteStream(outputPath);
      doc.pipe(stream);

      const fonts = registerDocumentFonts(doc);
      const accentColor = "#15803D"; // Professional Forest Green

      // Extract farmer details
      const farmerName = task.farmer?.full_name || task.pickup_contact_name || "N/A";
      const farmerMobile = task.farmer?.user?.mobile_number || task.pickup_contact_number || "N/A";
      const pickupAddress = task.pickup_address || "N/A";
      const finalizedAt = task.procurement_finalized_at || Date.now();
      const holdingStatus = task.holding_status === "released" ? "RELEASED TO INVENTORY" : "PRODUCT HOLDING STAGE";

      // ── Header Section ──
      const metadata = [
        { label: "Receipt #", value: `PRO-${task.delivery_number || "N/A"}` },
        { label: "Task Number", value: String(task.delivery_number || "N/A") },
        { label: "Finalized Date", value: formatDate(finalizedAt, true) },
        // { label: "Holding Status", value: holdingStatus },
      ];

      let currentY = renderDocumentHeader(doc, {
        title: "Procurement Receipt",
        accentColor,
        metadata,
        fonts,
      });

      // ── Farmer Details Block ──
      const extraRows = [
        { label: "Procurement State", value: "Locked & Finalized" },
        { label: "Facility Stage", value: "Warehouse Holding" },
      ];

      currentY = renderFarmerDetails(doc, {
        farmerName,
        mobile: farmerMobile,
        address: pickupAddress,
        extraRows,
        fonts,
        startY: currentY,
      });

      // ── Notice Banner (Zero Financial Details Notice) ──
      doc
        .roundedRect(MARGIN, currentY, CONTENT_WIDTH, 20, 3)
        .fillAndStroke("#F0FDF4", "#BBF7D0");

      doc
        .font(fonts.regular)
        .fontSize(8)
        .fillColor("#166534")
        .text(
          "Notice: This official receipt records physical collected quantities, grades, and hub inspection. It contains no financial or payment details.",
          MARGIN + 8,
          currentY + 5.5,
          { width: CONTENT_WIDTH - 16, lineBreak: false }
        );

      currentY += 28;

      // ── Table Definition ──
      const columns = [
        { id: "idx", label: "#", x: MARGIN, width: 25, align: "center" },
        { id: "product", label: "Product Name", x: MARGIN + 25, width: 125, align: "left" },
        { id: "requested", label: "Requested", x: MARGIN + 150, width: 65, align: "right" },
        { id: "collected", label: "Collected", x: MARGIN + 215, width: 65, align: "right" },
        { id: "wastage", label: "Wastage", x: MARGIN + 280, width: 60, align: "right" },
        { id: "accepted", label: "Accepted", x: MARGIN + 340, width: 65, align: "right" },
        { id: "grades", label: "Grade Classification", x: MARGIN + 405, width: 110, align: "left" },
      ];

      function renderProcurementTableHeader(y) {
        doc.rect(MARGIN, y, CONTENT_WIDTH, 19).fill("#14532D");
        doc.font(fonts.bold).fontSize(8).fillColor("#FFFFFF");

        columns.forEach((col) => {
          doc.text(col.label, col.x + 2, y + 5.5, {
            width: col.width - 4,
            align: col.align,
            lineBreak: false,
          });
        });

        return y + 19;
      }

      currentY = renderProcurementTableHeader(currentY);

      let totalReq = 0;
      let totalCol = 0;
      let totalWas = 0;
      let totalAcc = 0;

      const safeItems = Array.isArray(items) ? items : [];

      safeItems.forEach((item, index) => {
        const prodName = item.product?.product_name || `Product #${item.product_id || index + 1}`;
        const reqQty = parseFloat(item.requested_quantity_kg || 0);
        const colQty = parseFloat(item.collected_quantity_kg || 0);
        const wasQty = parseFloat(item.wastage_quantity_kg || 0);
        const accQty = parseFloat(item.accepted_quantity_kg || 0);

        totalReq += reqQty;
        totalCol += colQty;
        totalWas += wasQty;
        totalAcc += accQty;

        const gradeList = parseGradeBreakdown(item.grade_breakdown);
        let gradesText = "—";
        if (gradeList.length > 0) {
          gradesText = gradeList.map((g) => `Grade ${g.grade || "-"}: ${formatNumber(g.quantity_kg, 2)}kg`).join("\n");
        }

        doc.font(fonts.regular).fontSize(8);
        const prodHeight = doc.heightOfString(prodName, { width: 120 });
        const gradeHeight = doc.heightOfString(gradesText, { width: 105 });
        const rowHeight = Math.max(18, prodHeight + 6, gradeHeight + 6);

        if (currentY + rowHeight > MAX_CONTENT_Y) {
          doc.addPage();
          currentY = renderDocumentHeader(doc, {
            title: "Procurement Receipt (Contd.)",
            accentColor,
            metadata,
            fonts,
          });
          currentY = renderProcurementTableHeader(currentY);
        }

        const rowBg = index % 2 === 0 ? "#FAFAFA" : "#FFFFFF";
        doc.rect(MARGIN, currentY, CONTENT_WIDTH, rowHeight).fill(rowBg);

        doc
          .strokeColor("#E5E7EB")
          .lineWidth(0.5)
          .moveTo(MARGIN, currentY + rowHeight)
          .lineTo(MARGIN + CONTENT_WIDTH, currentY + rowHeight)
          .stroke();

        const textY = currentY + 4;

        // #
        doc
          .font(fonts.regular)
          .fontSize(8)
          .fillColor("#6B7280")
          .text(String(index + 1), columns[0].x, textY, { width: columns[0].width, align: "center", lineBreak: false });

        // Product Name (bold)
        doc
          .font(fonts.semiBold)
          .fontSize(8.5)
          .fillColor("#111827")
          .text(prodName, columns[1].x + 4, textY, { width: columns[1].width - 8, align: "left" });

        // Requested
        doc
          .font(fonts.regular)
          .fontSize(8)
          .fillColor("#374151")
          .text(`${formatNumber(reqQty, 2)} kg`, columns[2].x, textY, { width: columns[2].width - 4, align: "right", lineBreak: false });

        // Collected
        doc
          .font(fonts.regular)
          .fontSize(8)
          .fillColor("#374151")
          .text(`${formatNumber(colQty, 2)} kg`, columns[3].x, textY, { width: columns[3].width - 4, align: "right", lineBreak: false });

        // Wastage
        doc
          .font(fonts.regular)
          .fontSize(8)
          .fillColor(wasQty > 0 ? "#B91C1C" : "#374151")
          .text(`${formatNumber(wasQty, 2)} kg`, columns[4].x, textY, { width: columns[4].width - 4, align: "right", lineBreak: false });

        // Accepted (bold)
        doc
          .font(fonts.semiBold)
          .fontSize(8)
          .fillColor("#15803D")
          .text(`${formatNumber(accQty, 2)} kg`, columns[5].x, textY, { width: columns[5].width - 4, align: "right", lineBreak: false });

        // Grades
        doc
          .font(fonts.regular)
          .fontSize(7.5)
          .fillColor("#4B5563")
          .text(gradesText, columns[6].x + 4, textY, { width: columns[6].width - 8, align: "left" });

        currentY += rowHeight;
      });

      // ── Totals Row ──
      if (currentY + 22 > MAX_CONTENT_Y) {
        doc.addPage();
        currentY = 40;
      }

      doc.rect(MARGIN, currentY, CONTENT_WIDTH, 20).fill("#F0FDF4");
      doc
        .strokeColor("#15803D")
        .lineWidth(1)
        .moveTo(MARGIN, currentY)
        .lineTo(MARGIN + CONTENT_WIDTH, currentY)
        .moveTo(MARGIN, currentY + 20)
        .lineTo(MARGIN + CONTENT_WIDTH, currentY + 20)
        .stroke();

      const totalY = currentY + 5;
      doc.font(fonts.bold).fontSize(8.5).fillColor("#14532D");
      doc.text("TOTAL QUANTITIES", columns[1].x + 4, totalY, { lineBreak: false });

      doc.text(`${formatNumber(totalReq, 2)} kg`, columns[2].x, totalY, { width: columns[2].width - 4, align: "right", lineBreak: false });
      doc.text(`${formatNumber(totalCol, 2)} kg`, columns[3].x, totalY, { width: columns[3].width - 4, align: "right", lineBreak: false });
      doc.fillColor(totalWas > 0 ? "#B91C1C" : "#14532D").text(`${formatNumber(totalWas, 2)} kg`, columns[4].x, totalY, { width: columns[4].width - 4, align: "right", lineBreak: false });
      doc.fillColor("#15803D").text(`${formatNumber(totalAcc, 2)} kg`, columns[5].x, totalY, { width: columns[5].width - 4, align: "right", lineBreak: false });

      currentY += 28;

      // ── Inspection Remarks ──
      // if (task.procurement_remarks) {
      //   if (currentY + 44 > MAX_CONTENT_Y) {
      //     doc.addPage();
      //     currentY = 40;
      //   }

      //   doc
      //     .roundedRect(MARGIN, currentY, CONTENT_WIDTH, 38, 3)
      //     .fillAndStroke("#F9FAFB", "#E5E7EB");

      //   doc
      //     .font(fonts.bold)
      //     .fontSize(8)
      //     .fillColor("#374151")
      //     .text("Procurement & Warehouse Inspection Remarks:", MARGIN + 8, currentY + 6, { lineBreak: false });

      //   doc
      //     .font(fonts.regular)
      //     .fontSize(7.5)
      //     .fillColor("#4B5563")
      //     .text(task.procurement_remarks, MARGIN + 8, currentY + 18, { width: CONTENT_WIDTH - 16 });

      //   currentY += 46;
      // }

      // ── Bottom Signatory & Verification Block ──
      const bottomBlockHeight = 80;
      if (currentY + bottomBlockHeight > MAX_CONTENT_Y) {
        doc.addPage();
        currentY = 40;
      } else {
        currentY += 10;
      }

      // Left Column: Official Verification Notes
      doc
        .font(fonts.bold)
        .fontSize(8.5)
        .fillColor("#374151")
        .text("Verification Summary:", MARGIN, currentY, { lineBreak: false });

      doc
        .font(fonts.regular)
        .fontSize(8)
        .fillColor("#6B7280")
        .text("1. All gross and tare weights calibrated via certified digital scales.", MARGIN, currentY + 14, { lineBreak: false })
        .text("2. Physical grading conducted in compliance with APOM quality standards.", MARGIN, currentY + 26, { lineBreak: false })
        .text("3. Produce received into Product Holding Stage pending settlement approval.", MARGIN, currentY + 38, { lineBreak: false });

      // Right Column: Digital Signatory
      const sigX = 360;
      doc
        .font(fonts.regular)
        .fontSize(8.5)
        .fillColor("#6B7280")
        .text("For Agriculture Product Open Market", sigX, currentY, { width: 195, align: "center", lineBreak: false });

      // Handwritten cursive signature
      doc
        .font(fonts.script)
        .fontSize(18)
        .fillColor("#15803D")
        .text("Kavitha Manikanth", sigX, currentY + 12, { width: 195, align: "center", lineBreak: false });

      doc
        .strokeColor("#111827")
        .lineWidth(1)
        .moveTo(sigX + 25, currentY + 40)
        .lineTo(sigX + 170, currentY + 40)
        .stroke();

      doc
        .font(fonts.regular)
        .fontSize(8.5)
        .fillColor("#374151")
        .text("Authorized Inspection Officer", sigX, currentY + 44, { width: 195, align: "center", lineBreak: false });

      // Render footers across all generated pages
      renderAllFooters(doc, {
        docNote: "This document is permanently locked and digitally authorized by APOM Inspection Operations.",
        fonts,
      });

      doc.end();
      stream.on("finish", () => resolve(outputPath));
      stream.on("error", (err) => reject(err));
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * 2. PAYMENT RECEIPT (FINANCIAL SETTLEMENT - PRICING, PAYABLE & PROOF)
 * ─────────────────────────────────────────────────────────────────────────────
 */
function generatePaymentReceiptPDF(task, settlementItems, proofFilePath, outputPath) {
  return new Promise((resolve, reject) => {
    try {
      const targetDir = path.dirname(outputPath);
      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
      }

      const doc = new PDFDocument({ margin: MARGIN, size: "A4", bufferPages: true });
      const stream = fs.createWriteStream(outputPath);
      doc.pipe(stream);

      const fonts = registerDocumentFonts(doc);
      const accentColor = "#0F4C81"; // Professional Executive Blue

      // Extract farmer details & payment metadata
      const farmerName = task.farmer?.full_name || task.pickup_contact_name || "N/A";
      const farmerMobile = task.farmer?.user?.mobile_number || task.pickup_contact_number || "N/A";
      const pickupAddress = task.pickup_address || "N/A";
      const finalizedAt = task.payment_finalized_at || Date.now();
      const paymentMethod = (task.payment_method || "bank_transfer").toUpperCase().replace(/_/g, " ");
      const txnId = task.transaction_id || "N/A";
      const paymentStatus = (task.payment_status === "unpaid" || !task.payment_status ? "PAID" : task.payment_status.toUpperCase());

      // ── Header Section ──
      const metadata = [
        { label: "Receipt #", value: `PAY-${task.delivery_number || "N/A"}` },
        { label: "Task Number", value: String(task.delivery_number || "N/A") },
        { label: "Payment Date", value: formatDate(finalizedAt, false) },
        // { label: "Status", value: `${paymentStatus} (LOCKED)` },
      ];

      let currentY = renderDocumentHeader(doc, {
        title: "Payment Receipt",
        accentColor,
        metadata,
        fonts,
      });

      // ── Farmer Details Block ──
      const extraRows = [
        { label: "Payment Mode", value: paymentMethod },
        { label: "Transaction Ref", value: txnId.length > 18 ? txnId.substring(0, 18) + "..." : txnId },
      ];

      currentY = renderFarmerDetails(doc, {
        farmerName,
        mobile: farmerMobile,
        address: pickupAddress,
        extraRows,
        fonts,
        startY: currentY,
      });

      // ── Table Definition ──
      const columns = [
        { id: "idx", label: "#", x: MARGIN, width: 25, align: "center" },
        { id: "product", label: "Product Name", x: MARGIN + 25, width: 175, align: "left" },
        { id: "grade", label: "Grade", x: MARGIN + 200, width: 55, align: "center" },
        { id: "quantity", label: "Quantity (Kg)", x: MARGIN + 255, width: 85, align: "right" },
        { id: "rate", label: "Amount per Kg", x: MARGIN + 340, width: 85, align: "right" },
        { id: "total", label: "Total Amount", x: MARGIN + 425, width: 90, align: "right" },
      ];

      function renderPaymentTableHeader(y) {
        doc.rect(MARGIN, y, CONTENT_WIDTH, 19).fill("#0F4C81");
        doc.font(fonts.bold).fontSize(8.5).fillColor("#FFFFFF");

        columns.forEach((col) => {
          doc.text(col.label, col.x + 2, y + 5.5, {
            width: col.width - 4,
            align: col.align,
            lineBreak: false,
          });
        });

        return y + 19;
      }

      currentY = renderPaymentTableHeader(currentY);

      let totalSettledQty = 0;
      let grandTotalAmount = 0;

      const safeSettlements = Array.isArray(settlementItems) ? settlementItems : [];

      safeSettlements.forEach((item, index) => {
        const prodName = item.product?.product_name || `Product #${item.product_id || index + 1}`;
        const gradeText = item.grade ? `Grade ${item.grade}` : "Standard";
        const qty = parseFloat(item.settled_quantity_kg || 0);
        const rate = parseFloat(item.price_per_kg || 0);
        const amt = parseFloat(item.total_amount || 0);

        totalSettledQty += qty;
        grandTotalAmount += amt;

        doc.font(fonts.regular).fontSize(8.5);
        const prodHeight = doc.heightOfString(prodName, { width: 165 });
        const rowHeight = Math.max(18, prodHeight + 6);

        if (currentY + rowHeight > MAX_CONTENT_Y) {
          doc.addPage();
          currentY = renderDocumentHeader(doc, {
            title: "Payment Receipt (Contd.)",
            accentColor,
            metadata,
            fonts,
          });
          currentY = renderPaymentTableHeader(currentY);
        }

        const rowBg = index % 2 === 0 ? "#FAFAFA" : "#FFFFFF";
        doc.rect(MARGIN, currentY, CONTENT_WIDTH, rowHeight).fill(rowBg);

        doc
          .strokeColor("#E5E7EB")
          .lineWidth(0.5)
          .moveTo(MARGIN, currentY + rowHeight)
          .lineTo(MARGIN + CONTENT_WIDTH, currentY + rowHeight)
          .stroke();

        const textY = currentY + 4;

        // #
        doc
          .font(fonts.regular)
          .fontSize(8)
          .fillColor("#6B7280")
          .text(String(index + 1), columns[0].x, textY, { width: columns[0].width, align: "center", lineBreak: false });

        // Product Name (bold)
        doc
          .font(fonts.bold)
          .fontSize(8.5)
          .fillColor("#111827")
          .text(prodName, columns[1].x + 4, textY, { width: columns[1].width - 8, align: "left" });

        // Grade
        doc
          .font(fonts.regular)
          .fontSize(8)
          .fillColor("#374151")
          .text(gradeText, columns[2].x, textY, { width: columns[2].width, align: "center", lineBreak: false });

        // Settled Quantity
        doc
          .font(fonts.regular)
          .fontSize(8.5)
          .fillColor("#111827")
          .text(formatNumber(qty, 2), columns[3].x, textY, { width: columns[3].width - 4, align: "right", lineBreak: false });

        // Rate
        doc
          .font(fonts.regular)
          .fontSize(8.5)
          .fillColor("#374151")
          .text(formatCurrency(rate, fonts), columns[4].x, textY, { width: columns[4].width - 4, align: "right", lineBreak: false });

        // Total Amount
        doc
          .font(fonts.bold)
          .fontSize(8.5)
          .fillColor("#111827")
          .text(formatCurrency(amt, fonts), columns[5].x, textY, { width: columns[5].width - 4, align: "right", lineBreak: false });

        currentY += rowHeight;
      });

      // ── Wastage & Summary Bar (Immediately below table) ──
      let wastageQty = parseFloat(task.wastage_quantity_kg || 0);
      if (!wastageQty && Array.isArray(task.items)) {
        wastageQty = task.items.reduce((sum, it) => sum + parseFloat(it.wastage_quantity_kg || 0), 0);
      }
      const grossProcurement = totalSettledQty + wastageQty;
      const wastagePercent = grossProcurement > 0 ? ((wastageQty / grossProcurement) * 100).toFixed(1) : "0.0";

      if (currentY + 24 > MAX_CONTENT_Y) {
        doc.addPage();
        currentY = 40;
      }

      doc.rect(MARGIN, currentY, CONTENT_WIDTH, 22).fill("#F8FAFC");
      doc
        .strokeColor("#111827")
        .lineWidth(1)
        .moveTo(MARGIN, currentY)
        .lineTo(MARGIN + CONTENT_WIDTH, currentY)
        .moveTo(MARGIN, currentY + 22)
        .lineTo(MARGIN + CONTENT_WIDTH, currentY + 22)
        .stroke();

      // Left Box: Wastage
      doc
        .font(fonts.bold)
        .fontSize(7.5)
        .fillColor("#B91C1C")
        .text("WASTAGE DETAILS:", MARGIN + 8, currentY + 4, { lineBreak: false });

      doc
        .font(fonts.regular)
        .fontSize(7.5)
        .fillColor("#374151")
        .text(
          `Wastage Quantity: ${formatNumber(wastageQty, 2)} Kg (${wastagePercent}% of gross procurement)`,
          MARGIN + 8,
          currentY + 12,
          { lineBreak: false }
        );

      // Right Box: Total Quantity
      doc
        .font(fonts.bold)
        .fontSize(8.5)
        .fillColor("#111827")
        .text(`Total Qty: ${formatNumber(totalSettledQty, 3)} kg`, 340, currentY + 6.5, {
          width: CONTENT_WIDTH - (340 - MARGIN) - 8,
          align: "right",
          lineBreak: false,
        });

      currentY += 28;

      // ── Calculations Summary (Right Aligned) ──
      const summaryWidth = 270;
      const summaryX = MARGIN + CONTENT_WIDTH - summaryWidth;

      if (currentY + 65 > MAX_CONTENT_Y) {
        doc.addPage();
        currentY = 40;
      }

      // Total Amount Row (Bold with borders)
      doc.rect(summaryX, currentY, summaryWidth, 22).fill("#F0F4F8");
      doc
        .strokeColor("#111827")
        .lineWidth(1)
        .moveTo(summaryX, currentY)
        .lineTo(summaryX + summaryWidth, currentY)
        .moveTo(summaryX, currentY + 22)
        .lineTo(summaryX + summaryWidth, currentY + 22)
        .stroke();

      doc
        .font(fonts.bold)
        .fontSize(9.5)
        .fillColor("#111827")
        .text("Total Amount", summaryX + 8, currentY + 6, { lineBreak: false });

      doc
        .font(fonts.bold)
        .fontSize(10.5)
        .fillColor("#0F4C81")
        .text(formatCurrency(grandTotalAmount, fonts), summaryX + 8, currentY + 5.5, {
          width: summaryWidth - 16,
          align: "right",
          lineBreak: false,
        });

      currentY += 26;

      // Total in words
      doc
        .font(fonts.regular)
        .fontSize(7.5)
        .fillColor("#4B5563")
        .text(`Total in words: ${numberToWordsINR(grandTotalAmount)}`, MARGIN, currentY, {
          width: CONTENT_WIDTH,
          align: "right",
          lineBreak: false,
        });

      currentY += 13;

      // Amount Paid Row
      doc
        .font(fonts.bold)
        .fontSize(9.5)
        .fillColor("#111827")
        .text(
          `Amount Paid:   ${formatCurrency(grandTotalAmount, fonts)}`,
          MARGIN,
          currentY,
          { width: CONTENT_WIDTH, align: "right", lineBreak: false }
        );

      doc
        .strokeColor("#E5E7EB")
        .lineWidth(0.5)
        .moveTo(MARGIN, currentY + 14)
        .lineTo(MARGIN + CONTENT_WIDTH, currentY + 14)
        .stroke();

      currentY += 20;

      // ── Bottom Layout: Payment Details & Signatory ──
      const bottomLayoutHeight = 70;
      if (currentY + bottomLayoutHeight > MAX_CONTENT_Y) {
        doc.addPage();
        currentY = 40;
      }

      const bottomStartY = currentY;

      // Left Column: Payment Details
      doc
        .font(fonts.bold)
        .fontSize(9)
        .fillColor("#111827")
        .text("Payment Details:", MARGIN, bottomStartY, { lineBreak: false });

      const payRows = [
        { label: "Payment Status", value: paymentStatus },
        { label: "Payment Method", value: paymentMethod },
        { label: "Payment Date", value: formatDate(finalizedAt, false) },
        { label: "Transaction ID", value: txnId },
      ];

      let payDetailY = bottomStartY + 13;
      payRows.forEach((r) => {
        doc
          .font(fonts.semiBold)
          .fontSize(8)
          .fillColor("#6B7280")
          .text(`${r.label}:`, MARGIN, payDetailY, { width: 105, lineBreak: false });

        doc
          .font(fonts.bold)
          .fontSize(8)
          .fillColor("#111827")
          .text(r.value, MARGIN + 110, payDetailY, { width: 160, lineBreak: false });

        payDetailY += 12;
      });

      // Right Column: Signatory
      const sigX = 360;
      doc
        .font(fonts.regular)
        .fontSize(8)
        .fillColor("#6B7280")
        .text("For Agriculture Product Open Market", sigX, bottomStartY, { width: 195, align: "center", lineBreak: false });

      // Handwritten cursive signature in ink blue
      doc
        .font(fonts.script)
        .fontSize(22)
        .fillColor("#0F4C81")
        .text("Kavitha Manikanth", sigX, bottomStartY + 10, { width: 195, align: "center", lineBreak: false });

      doc
        .strokeColor("#111827")
        .lineWidth(1)
        .moveTo(sigX + 25, bottomStartY + 38)
        .lineTo(sigX + 170, bottomStartY + 38)
        .stroke();

      doc
        .font(fonts.regular)
        .fontSize(8)
        .fillColor("#374151")
        .text("Authorized Signatory", sigX, bottomStartY + 42, { width: 195, align: "center", lineBreak: false });

      currentY = Math.max(payDetailY + 6, bottomStartY + 58) + 18;

      // ── Notes Section ──
      if (currentY + 30 > MAX_CONTENT_Y) {
        doc.addPage();
        currentY = 40;
      }

      doc
        .font(fonts.bold)
        .fontSize(8)
        .fillColor("#374151")
        .text("Notes: ", MARGIN, currentY, { continued: true });

      doc
        .font(fonts.regular)
        .fillColor("#6B7280")
        .text("Thank you for your business. For any settlement inquiries, contact APOM Finance at apomlogistics1@gmail.com.", { lineBreak: false });

      // Render footers across all generated pages
      renderAllFooters(doc, {
        docNote: "This is a digitally signed document. Agriculture Product Open Market Finance Division.",
        fonts,
      });

      doc.end();
      stream.on("finish", () => resolve(outputPath));
      stream.on("error", (err) => reject(err));
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = {
  generateProcurementReceiptPDF,
  generatePaymentReceiptPDF,
};
