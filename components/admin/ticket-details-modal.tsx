"use client";

/**
 * Ticket Details Modal Component
 * Requirements: 18.5, 18.6, 18.7
 */

import { useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { PRIORITY_TONE } from "@/components/admin/status-tone";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { formatDateTime } from "@/lib/format/locale";
import {
  updateSupportTicketStatus,
  addSupportTicketNote,
} from "@/lib/actions/support";
import type {
  SupportTicketStatus,
  SupportTicketPriority,
} from "@/types/database.types";
import type { SupportTicketWithDetails } from "@/lib/actions/support";

interface TicketDetailsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ticket: SupportTicketWithDetails | null;
  onUpdate: () => void;
}

export function TicketDetailsModal({
  open,
  onOpenChange,
  ticket,
  onUpdate,
}: TicketDetailsModalProps) {
  const [newNote, setNewNote] = useState("");
  const [submittingNote, setSubmittingNote] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  if (!ticket) return null;

  // Get status badge
  const getStatusBadge = (status: SupportTicketStatus) => {
    const variants: Record<
      SupportTicketStatus,
      { variant: "default" | "secondary" | "destructive"; label: string }
    > = {
      open: { variant: "default", label: "Open" },
      in_progress: { variant: "secondary", label: "In Progress" },
      resolved: { variant: "default", label: "Resolved" },
      closed: { variant: "secondary", label: "Closed" },
    };

    const config = variants[status];
    return (
      <Badge variant={config.variant} className="capitalize">
        {config.label}
      </Badge>
    );
  };

  // Get priority badge
  const getPriorityBadge = (priority: SupportTicketPriority) => {
    const colors = PRIORITY_TONE;

    return (
      <Badge variant="outline" className={`capitalize ${colors[priority]}`}>
        {priority}
      </Badge>
    );
  };

  // Handle status update
  const handleStatusUpdate = async (newStatus: SupportTicketStatus) => {
    setUpdatingStatus(true);
    const result = await updateSupportTicketStatus(ticket.id, newStatus);

    if (result.success) {
      toast.success("Ticket status updated successfully");
      onUpdate();
      onOpenChange(false);
    } else {
      toast.error(result.error || "Failed to update ticket status");
    }
    setUpdatingStatus(false);
  };

  // Handle add note
  const handleAddNote = async () => {
    if (!newNote.trim()) {
      toast.error("Please enter a note");
      return;
    }

    setSubmittingNote(true);
    const result = await addSupportTicketNote(ticket.id, newNote.trim());

    if (result.success) {
      toast.success("Note added successfully");
      setNewNote("");
      onUpdate();
    } else {
      toast.error(result.error || "Failed to add note");
    }
    setSubmittingNote(false);
  };

  // Get internal notes
  const internalNotes =
    (ticket.internal_notes as any)?.notes ||
    (Array.isArray(ticket.internal_notes) ? ticket.internal_notes : []);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-surface-inverse/60 p-4">
        <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-lg border border-border bg-surface-raised shadow-lg">
          {/* Header */}
          <div className="sticky top-0 z-10 border-b border-border bg-surface-raised p-6">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-2xl font-bold text-text-primary">
                  Ticket Details
                </h2>
                <p className="mt-1 text-sm text-text-muted">
                  View and manage support ticket
                </p>
              </div>
              <button
                onClick={() => onOpenChange(false)}
                className="text-text-muted hover:text-text-primary"
                type="button"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Content */}
          <div className="p-6 space-y-6">
            {/* Ticket Information */}
            <div className="rounded-lg border border-border bg-surface p-6">
              <div className="flex items-start justify-between mb-4">
                <h3 className="text-lg font-semibold text-text-primary">
                  {ticket.subject}
                </h3>
                <div className="flex gap-2">
                  {getStatusBadge(ticket.status)}
                  {getPriorityBadge(ticket.priority)}
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <div className="text-sm text-text-muted">Description</div>
                  <div className="mt-1 text-text-primary">
                    {ticket.description}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <div className="text-sm text-text-muted">Created</div>
                    <div className="mt-1 text-text-primary">
                      {formatDateTime(ticket.created_at)}
                    </div>
                  </div>
                  <div>
                    <div className="text-sm text-text-muted">
                      Last Updated
                    </div>
                    <div className="mt-1 text-text-primary">
                      {formatDateTime(ticket.updated_at)}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Customer Details */}
            <div className="rounded-lg border border-border bg-surface p-6">
              <h3 className="mb-4 text-lg font-semibold text-text-primary">
                Customer Details
              </h3>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <div className="text-sm text-text-muted">Name</div>
                  <div className="mt-1 font-medium text-text-primary">
                    {ticket.customer?.full_name || "N/A"}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-text-muted">Email</div>
                  <div className="mt-1 font-medium text-text-primary">
                    {ticket.customer?.email || "N/A"}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-text-muted">Phone</div>
                  <div className="mt-1 font-medium text-text-primary">
                    {ticket.customer?.phone || "N/A"}
                  </div>
                </div>
              </div>
            </div>

            {/* Status Update */}
            <div className="rounded-lg border border-border bg-surface p-6">
              <h3 className="mb-4 text-lg font-semibold text-text-primary">
                Update Status
              </h3>
              <div className="flex flex-wrap gap-2">
                {(["open", "in_progress", "resolved", "closed"] as const).map(
                  (status) => (
                    <Button
                      key={status}
                      variant={ticket.status === status ? "default" : "outline"}
                      size="sm"
                      onClick={() => handleStatusUpdate(status)}
                      disabled={updatingStatus || ticket.status === status}
                      className={
                        ticket.status === status
                          ? "bg-accent-gold text-accent-gold-foreground hover:bg-accent-gold/90"
                          : ""
                      }
                    >
                      {status.replace("_", " ")}
                    </Button>
                  ),
                )}
              </div>
              <p className="mt-2 text-xs text-text-muted">
                Customer will receive an email notification when status changes
              </p>
            </div>

            {/* Internal Notes */}
            <div className="rounded-lg border border-border bg-surface p-6">
              <h3 className="mb-4 text-lg font-semibold text-text-primary">
                Internal Notes
              </h3>

              {/* Existing Notes */}
              {internalNotes.length > 0 ? (
                <div className="space-y-3 mb-4">
                  {internalNotes.map((note: any, index: number) => (
                    <div
                      key={index}
                      className="rounded-lg border border-border bg-surface-raised p-4"
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div className="font-medium text-text-primary">
                          {note.admin_name || "Admin"}
                        </div>
                        <div className="text-xs text-text-muted">
                          {formatDateTime(note.created_at)}
                        </div>
                      </div>
                      <div className="text-sm text-text-muted">
                        {note.note}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="mb-4 py-4 text-center text-sm text-text-muted">
                  No internal notes yet
                </div>
              )}

              {/* Add New Note */}
              <div className="space-y-2">
                <Label htmlFor="new-note" className="text-text-primary">
                  Add Internal Note
                </Label>
                <Textarea
                  id="new-note"
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder="Enter internal note (not visible to customer)..."
                  className="border-input bg-surface text-text-primary"
                  rows={3}
                />
                <Button
                  onClick={handleAddNote}
                  disabled={submittingNote || !newNote.trim()}
                  className="bg-accent-gold text-accent-gold-foreground hover:bg-accent-gold/90"
                >
                  {submittingNote ? "Adding..." : "Add Note"}
                </Button>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="sticky bottom-0 border-t border-border bg-surface-raised p-6">
            <div className="flex justify-end">
              <Button
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="border-accent-gold/40 text-text-primary hover:bg-accent-gold/10"
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
