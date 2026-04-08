import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./UserActionsMenu.css";

const PANEL_WIDTH = 200;

export default function UserActionsMenu({
  userId,
  currentUserId,
  isOpen,
  onToggle,
  onClose,
  onEditProfile,
  isActive,
  onEnable,
  onDisable,
}) {
  const triggerRef = useRef(null);
  const [panelPosition, setPanelPosition] = useState({ top: 0, left: 0 });

  useEffect(() => {
    if (!isOpen || !triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const padding = 8;
    let top = rect.bottom + padding;
    let left = rect.right - PANEL_WIDTH;
    if (left < padding) left = padding;
    if (left + PANEL_WIDTH > window.innerWidth - padding)
      left = window.innerWidth - PANEL_WIDTH - padding;
    if (top + 180 > window.innerHeight - padding)
      top = rect.top - 180 - padding;
    setPanelPosition({ top, left });
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e) => {
      const trigger = triggerRef.current;
      const panel = document.querySelector(".user-actions-menu__panel--fixed");
      if (
        trigger &&
        !trigger.contains(e.target) &&
        panel &&
        !panel.contains(e.target)
      ) {
        onClose();
      }
    };
    document.addEventListener("click", handleClickOutside, true);
    return () =>
      document.removeEventListener("click", handleClickOutside, true);
  }, [isOpen, onClose]);

  const panel = isOpen ? (
    <div
      className="user-actions-menu__panel user-actions-menu__panel--fixed"
      style={{ top: panelPosition.top, left: panelPosition.left }}
    >
      <button
        type="button"
        className="user-actions-menu__item"
        onClick={onEditProfile}
      >
        <i className="ti ti-edit" /> Edit
      </button>
      {isActive !== false ? (
        <button
          type="button"
          className="user-actions-menu__item user-actions-menu__item--danger"
          onClick={onDisable}
          disabled={currentUserId === userId}
          title={currentUserId === userId ? "Cannot disable your own account" : "Disable user"}
        >
          <i className="ti ti-user-off" /> Disable
        </button>
      ) : (
        <button
          type="button"
          className="user-actions-menu__item user-actions-menu__item--success"
          onClick={onEnable}
        >
          <i className="ti ti-user-check" /> Enable
        </button>
      )}
    </div>
  ) : null;

  return (
    <div className="user-actions-menu">
      <button
        ref={triggerRef}
        type="button"
        className="user-actions-menu__trigger"
        onClick={(e) => {
          e.stopPropagation();
          onToggle(userId);
        }}
        aria-expanded={isOpen}
        aria-haspopup="true"
        aria-label={isOpen ? "Close actions menu" : "Open actions menu"}
      >
        <span className="user-actions-menu__dots" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      </button>
      {createPortal(panel, document.body)}
    </div>
  );
}