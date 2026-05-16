/**
 * PDF Generator Service
 * Generates professional property PDFs with Imobit branding
 */

import PDFDocument from "pdfkit";
import type { Property } from "@shared/schema";

export interface ImobitBranding {
  companyName: string;
  tagline: string;
  phone: string;
  email: string;
  website: string;
  address: string;
  primaryColor: string;
  secondaryColor: string;
}

const DEFAULT_BRANDING: ImobitBranding = {
  companyName: "IMOBIT",
  tagline: "A sua imobiliaria de confianca",
  phone: "+351 910 603 386",
  email: "caiqueimobit@gmail.com",
  website: "imobitc.com",
  address: "Setubal, Portugal",
  primaryColor: "#1e3a5f",
  secondaryColor: "#f59e0b",
};

export class PDFGeneratorService {
  private branding: ImobitBranding;

  constructor(branding?: Partial<ImobitBranding>) {
    this.branding = { ...DEFAULT_BRANDING, ...branding };
  }

  /**
   * Generate property PDF buffer
   */
  async generatePropertyPDF(property: Property): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      try {
        const doc = new PDFDocument({
          size: "A4",
          margin: 50,
          info: {
            Title: property.title,
            Author: this.branding.companyName,
            Subject: "Ficha de Imovel",
          },
        });

        const chunks: Buffer[] = [];
        doc.on("data", (chunk) => chunks.push(chunk));
        doc.on("end", () => resolve(Buffer.concat(chunks)));
        doc.on("error", reject);

        // Generate content
        this.addHeader(doc);
        this.addPropertyTitle(doc, property);
        this.addPropertyDetails(doc, property);
        this.addPriceSection(doc, property);
        this.addFeatures(doc, property);
        this.addDescription(doc, property);
        this.addFooter(doc);

        doc.end();
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Add header with Imobit branding
   */
  private addHeader(doc: PDFKit.PDFDocument): void {
    const pageWidth = doc.page.width - 100;

    // Header background
    doc.rect(50, 50, pageWidth, 80).fill("#1e3a5f");

    // Company name
    doc
      .fontSize(28)
      .fillColor("#ffffff")
      .font("Helvetica-Bold")
      .text(this.branding.companyName, 70, 65, { width: pageWidth - 40 });

    // Tagline
    doc
      .fontSize(12)
      .fillColor("#f59e0b")
      .font("Helvetica")
      .text(this.branding.tagline, 70, 100, { width: pageWidth - 40 });

    // Contact info on right
    doc
      .fontSize(10)
      .fillColor("#ffffff")
      .text(this.branding.phone, 350, 70, { width: 180, align: "right" })
      .text(this.branding.email, 350, 85, { width: 180, align: "right" })
      .text(this.branding.website, 350, 100, { width: 180, align: "right" });

    doc.moveDown(3);
  }

  /**
   * Add property title section
   */
  private addPropertyTitle(doc: PDFKit.PDFDocument, property: Property): void {
    doc.y = 150;

    // Property title
    doc
      .fontSize(22)
      .fillColor("#1e3a5f")
      .font("Helvetica-Bold")
      .text(property.title, 50, doc.y, { width: doc.page.width - 100 });

    doc.moveDown(0.5);

    // Location
    doc
      .fontSize(14)
      .fillColor("#666666")
      .font("Helvetica")
      .text(`${property.location} - ${property.city}`, 50, doc.y);

    doc.moveDown(1.5);
  }

  /**
   * Add property details grid
   */
  private addPropertyDetails(
    doc: PDFKit.PDFDocument,
    property: Property
  ): void {
    const startY = doc.y;
    const colWidth = (doc.page.width - 100) / 4;

    // Details boxes
    const details = [
      { label: "Quartos", value: property.bedrooms.toString() },
      { label: "WC", value: property.bathrooms.toString() },
      { label: "Area", value: `${property.area} m2` },
      { label: "Tipo", value: this.translatePropertyType(property.propertyType) },
    ];

    details.forEach((detail, index) => {
      const x = 50 + index * colWidth;

      // Box background
      doc.rect(x, startY, colWidth - 10, 60).fill("#f3f4f6");

      // Label
      doc
        .fontSize(10)
        .fillColor("#666666")
        .font("Helvetica")
        .text(detail.label, x + 10, startY + 10, { width: colWidth - 20 });

      // Value
      doc
        .fontSize(18)
        .fillColor("#1e3a5f")
        .font("Helvetica-Bold")
        .text(detail.value, x + 10, startY + 28, { width: colWidth - 20 });
    });

    doc.y = startY + 80;
  }

  /**
   * Add price section
   */
  private addPriceSection(doc: PDFKit.PDFDocument, property: Property): void {
    const priceFormatted = this.formatPrice(property.price);

    // Price box
    doc
      .rect(50, doc.y, doc.page.width - 100, 50)
      .fill("#f59e0b");

    doc
      .fontSize(14)
      .fillColor("#ffffff")
      .font("Helvetica")
      .text("PRECO:", 70, doc.y + 10);

    doc
      .fontSize(24)
      .fillColor("#ffffff")
      .font("Helvetica-Bold")
      .text(priceFormatted, 70, doc.y + 25);

    if (property.rentalPrice) {
      doc
        .fontSize(12)
        .fillColor("#ffffff")
        .font("Helvetica")
        .text(
          `Renda: ${this.formatPrice(property.rentalPrice)}/mes`,
          350,
          doc.y + 18,
          { width: 180, align: "right" }
        );
    }

    doc.y += 70;
  }

  /**
   * Add features list
   */
  private addFeatures(doc: PDFKit.PDFDocument, property: Property): void {
    const features = this.parseFeatures(property.features);
    if (features.length === 0) return;

    doc
      .fontSize(14)
      .fillColor("#1e3a5f")
      .font("Helvetica-Bold")
      .text("Caracteristicas:", 50, doc.y);

    doc.moveDown(0.5);

    const colWidth = (doc.page.width - 100) / 2;
    const startY = doc.y;
    let currentY = startY;
    let col = 0;

    for (const feature of features) {
      const x = 50 + col * colWidth;

      doc
        .fontSize(11)
        .fillColor("#333333")
        .font("Helvetica")
        .text(`• ${feature}`, x, currentY, { width: colWidth - 20 });

      col = (col + 1) % 2;
      if (col === 0) currentY += 18;
    }

    doc.y = currentY + 30;
  }

  /**
   * Add description section
   */
  private addDescription(doc: PDFKit.PDFDocument, property: Property): void {
    if (!property.description) return;

    // Check if we need a new page
    if (doc.y > 600) {
      doc.addPage();
      this.addHeader(doc);
      doc.y = 150;
    }

    doc
      .fontSize(14)
      .fillColor("#1e3a5f")
      .font("Helvetica-Bold")
      .text("Descricao:", 50, doc.y);

    doc.moveDown(0.5);

    // Clean description - remove external links and mentions
    const cleanDescription = this.cleanDescription(property.description);

    doc
      .fontSize(11)
      .fillColor("#333333")
      .font("Helvetica")
      .text(cleanDescription, 50, doc.y, {
        width: doc.page.width - 100,
        align: "justify",
      });

    doc.moveDown(2);
  }

  /**
   * Add footer with contact info
   */
  private addFooter(doc: PDFKit.PDFDocument): void {
    const pageHeight = doc.page.height;
    const footerY = pageHeight - 80;

    // Footer line
    doc
      .moveTo(50, footerY)
      .lineTo(doc.page.width - 50, footerY)
      .strokeColor("#1e3a5f")
      .lineWidth(2)
      .stroke();

    // Footer text
    doc
      .fontSize(10)
      .fillColor("#666666")
      .font("Helvetica")
      .text(
        `${this.branding.companyName} | ${this.branding.phone} | ${this.branding.email}`,
        50,
        footerY + 15,
        { width: doc.page.width - 100, align: "center" }
      );

    doc
      .fontSize(9)
      .fillColor("#999999")
      .text(
        `${this.branding.address} | ${this.branding.website}`,
        50,
        footerY + 30,
        { width: doc.page.width - 100, align: "center" }
      );

    // Date generated
    doc
      .fontSize(8)
      .fillColor("#cccccc")
      .text(
        `Gerado em: ${new Date().toLocaleDateString("pt-PT")}`,
        50,
        footerY + 45,
        { width: doc.page.width - 100, align: "center" }
      );
  }

  /**
   * Format price to Portuguese Euro format
   */
  private formatPrice(price: number): string {
    return new Intl.NumberFormat("pt-PT", {
      style: "currency",
      currency: "EUR",
      maximumFractionDigits: 0,
    }).format(price);
  }

  /**
   * Translate property type to Portuguese
   */
  private translatePropertyType(type: string): string {
    const translations: { [key: string]: string } = {
      apartment: "Apartamento",
      house: "Moradia",
      condo: "Condominio",
      land: "Terreno",
      commercial: "Comercial",
      villa: "Vivenda",
      studio: "Estudio",
    };
    return translations[type?.toLowerCase()] || type || "Imovel";
  }

  /**
   * Parse features from various formats
   */
  private parseFeatures(features: any): string[] {
    if (!features) return [];
    if (Array.isArray(features)) return features;
    if (typeof features === "string") {
      try {
        const parsed = JSON.parse(features);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [features];
      }
    }
    return [];
  }

  /**
   * Clean description - remove external references and competitor branding
   */
  private cleanDescription(description: string): string {
    // Remove URLs
    let clean = description.replace(/https?:\/\/[^\s]+/gi, "");

    // Remove common competitor mentions
    const competitors = [
      "idealista",
      "imovirtual",
      "casa sapo",
      "remax",
      "era",
      "century",
      "keller williams",
    ];
    for (const competitor of competitors) {
      const regex = new RegExp(competitor, "gi");
      clean = clean.replace(regex, "");
    }

    // Remove reference codes from other agencies
    clean = clean.replace(/ref[.:]\s*\w+/gi, "");
    clean = clean.replace(/referencia[.:]\s*\w+/gi, "");

    // Clean up extra whitespace
    clean = clean.replace(/\s+/g, " ").trim();

    return clean;
  }
}

export const pdfGenerator = new PDFGeneratorService();
