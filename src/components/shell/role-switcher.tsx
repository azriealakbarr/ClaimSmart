"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { OPERATOR_ROLES, OPERATORS, type OperatorRole } from "@/lib/demo/operators";
import { useSandbox } from "@/lib/demo/store";

export function RoleSwitcher() {
  const { activeRole, setActiveRole, rolePending } = useSandbox();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const operator = OPERATORS[activeRole];

  useEffect(() => {
    if (!open) return;
    const root = rootRef.current;
    root?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus();

    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (event.target instanceof Node && root?.contains(event.target)) return;
      setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      triggerRef.current?.focus();
    };
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  const choose = (role: OperatorRole) => {
    if (role !== activeRole) void setActiveRole(role);
    setOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <div
      ref={rootRef}
      className="role-switch"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        className="shell-pill-button role-pill"
        aria-expanded={open}
        aria-controls={menuId}
        aria-busy={rolePending}
        disabled={rolePending}
        aria-label={`Operator role: ${operator.role} · ${operator.title}. Change role`}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="role-chip">{operator.role}</span>
        <span className="role-pill-title">
          <span aria-hidden="true">· </span>
          {operator.title}
        </span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      </button>

      <div id={menuId} className="role-menu" role="group" aria-label="Operator role" hidden={!open}>
        <p className="role-menu-title">Operator role</p>
        {OPERATOR_ROLES.map((role) => {
          const profile = OPERATORS[role];
          const active = role === activeRole;
          return (
            <button
              key={role}
              type="button"
              className="role-option"
              aria-pressed={active}
              onClick={() => choose(role)}
            >
              <span className="role-chip">{profile.role}</span>
              <span className="role-option-text">
                <strong>{profile.title}</strong>
                <span>
                  {profile.organization} · {profile.desk}
                </span>
              </span>
              {active ? <Check className="h-4 w-4 shrink-0" aria-hidden="true" /> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
