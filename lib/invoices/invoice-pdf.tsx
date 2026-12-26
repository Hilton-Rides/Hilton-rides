/**
 * Server-side PDF rendering for invoices, credit notes and receipts
 * (Requirements 20.4, 20.8, 20.9). Draws only the content built by
 * invoice-core; there is deliberately no logo and no wording that implies an
 * affiliation with Hilton or Transcorp Hilton.
 */
import "server-only";
import React from "react";
import { Document, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import {
  formatDocumentDate,
  formatKobo,
  type InvoiceDocument,
  type ReceiptDocument,
} from "./invoice-core";

const styles = StyleSheet.create({
  page: { padding: 40, fontSize: 10, fontFamily: "Helvetica", color: "#111" },
  header: { flexDirection: "row", justifyContent: "space-between", marginBottom: 24 },
  business: { fontSize: 14, fontFamily: "Helvetica-Bold" },
  title: { fontSize: 18, fontFamily: "Helvetica-Bold", textAlign: "right" },
  muted: { color: "#555" },
  block: { marginBottom: 14 },
  row: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 },
  tableHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: "#999",
    paddingBottom: 4,
    fontFamily: "Helvetica-Bold",
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "#999",
    paddingTop: 4,
    marginTop: 4,
    fontFamily: "Helvetica-Bold",
  },
  label: { fontFamily: "Helvetica-Bold" },
});

function Row({ left, right, bold }: { left: string; right: string; bold?: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={bold ? styles.label : undefined}>{left}</Text>
      <Text style={bold ? styles.label : undefined}>{right}</Text>
    </View>
  );
}

function Header({ business, address, title, number }: {
  business: string;
  address: string;
  title: string;
  number?: string;
}) {
  return (
    <View style={styles.header}>
      <View>
        <Text style={styles.business}>{business}</Text>
        {address ? <Text style={styles.muted}>{address}</Text> : null}
      </View>
      <View>
        <Text style={styles.title}>{title}</Text>
        {number ? <Text style={{ textAlign: "right" }}>{number}</Text> : null}
      </View>
    </View>
  );
}

export function InvoicePdf({ doc }: { doc: InvoiceDocument }) {
  const money = (k: number) => formatKobo(k, doc.currency);
  const included = doc.lines.filter((l) => !l.informational);
  const informational = doc.lines.filter((l) => l.informational);
  const window =
    doc.pickupAt || doc.returnAt
      ? `${formatDocumentDate(doc.pickupAt)} to ${formatDocumentDate(doc.returnAt)}`
      : "";
  return (
    <Document title={`${doc.title} ${doc.number}`}>
      <Page size="A4" style={styles.page}>
        <Header
          business={doc.businessName}
          address={doc.businessAddress}
          title={doc.title}
          number={doc.number}
        />
        <View style={styles.block}>
          <Row left="Date issued" right={formatDocumentDate(doc.issuedAt)} />
          {doc.originalInvoiceNumber && doc.kind !== "invoice" ? (
            <Row left="Original invoice" right={doc.originalInvoiceNumber} />
          ) : null}
          <Row left="Booking reference" right={doc.bookingReference} />
          <Row left="Customer" right={doc.customerName} />
          {doc.vehicle ? <Row left="Vehicle" right={doc.vehicle} /> : null}
          {doc.serviceType ? <Row left="Service type" right={doc.serviceType} /> : null}
          {window ? <Row left="Rental window" right={window} /> : null}
        </View>
        <View style={styles.block}>
          <View style={styles.tableHead}>
            <Text>Description</Text>
            <Text>Amount</Text>
          </View>
          {included.map((l, i) => (
            <Row
              key={i}
              left={l.quantity ? `${l.label} x${l.quantity}` : l.label}
              right={money(l.amountKobo)}
            />
          ))}
          {doc.discountKobo > 0 ? <Row left="Discount" right={money(-doc.discountKobo)} /> : null}
          {doc.loyaltyDiscountKobo > 0 ? (
            <Row left="Loyalty discount" right={money(-doc.loyaltyDiscountKobo)} />
          ) : null}
          {doc.taxKobo !== 0 ? <Row left="Tax" right={money(doc.taxKobo)} /> : null}
          <View style={styles.totalRow}>
            <Text>Total</Text>
            <Text>{money(doc.totalKobo)}</Text>
          </View>
        </View>
        {doc.kind === "invoice" ? (
          <View style={styles.block}>
            <Row left="Amount paid" right={money(doc.amountPaidKobo)} />
            <Row left="Balance due" right={money(doc.balanceDueKobo ?? 0)} bold />
          </View>
        ) : null}
        {informational.length > 0 ? (
          <View style={styles.block}>
            <Text style={styles.muted}>Not included in the total:</Text>
            {informational.map((l, i) => (
              <Row key={i} left={l.label} right={money(l.amountKobo)} />
            ))}
          </View>
        ) : null}
      </Page>
    </Document>
  );
}

export function ReceiptPdf({ doc }: { doc: ReceiptDocument }) {
  return (
    <Document title={`Receipt ${doc.transactionReference}`}>
      <Page size="A4" style={styles.page}>
        <Header business={doc.businessName} address={doc.businessAddress} title="Receipt" />
        <View style={styles.block}>
          <Row left="Transaction reference" right={doc.transactionReference} />
          <Row left="Payment provider" right={doc.provider} />
          <Row left="Payment date" right={formatDocumentDate(doc.paidAt)} />
          <Row left="Booking reference" right={doc.bookingReference} />
          <Row left="Customer" right={doc.customerName} />
          {doc.invoiceNumber ? <Row left="Invoice" right={doc.invoiceNumber} /> : null}
        </View>
        <View style={styles.totalRow}>
          <Text>Amount paid</Text>
          <Text>{formatKobo(doc.amountKobo, doc.currency)}</Text>
        </View>
      </Page>
    </Document>
  );
}

export async function renderInvoicePdf(doc: InvoiceDocument): Promise<Buffer> {
  return renderToBuffer(<InvoicePdf doc={doc} />);
}

export async function renderReceiptPdf(doc: ReceiptDocument): Promise<Buffer> {
  return renderToBuffer(<ReceiptPdf doc={doc} />);
}
