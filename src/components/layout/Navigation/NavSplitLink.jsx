// tuf-search: #NavSplitLink #layout #navigation
import React from "react";
import { useTranslation } from "react-i18next";
import { isExternalNavPath } from "./navigationConfig";
import "./navSplitLink.css";

const VARIANT_CLASS = {
  desktop: {
    item: "nav-dropdown-item",
    label: "nav-dropdown-item-label",
  },
  mobile: {
    item: "nav-mobile-dropdown-item",
    label: "nav-mobile-dropdown-item-label",
  },
};

export function isSplitLinkItem(item) {
  return Boolean(
    item?.sideLink?.to &&
      isExternalNavPath(item.to) &&
      isExternalNavPath(item.sideLink.to),
  );
}

export function NavSplitLink({ item, label, variant = "desktop", onActivate }) {
  const { t } = useTranslation("components");
  const variantClass = VARIANT_CLASS[variant] || VARIANT_CLASS.desktop;
  const side = item.sideLink;
  const sideLabel = side.ariaTranslationKey
    ? t(side.ariaTranslationKey)
    : side.label;

  const activate = (handler) => {
    handler?.();
    onActivate?.();
  };

  return (
    <div
      className={`${variantClass.item} nav-dropdown-item--icon-link`}
      role="presentation"
    >
      <a
        href={item.to}
        role="menuitem"
        className="nav-dropdown-item__target"
        onClick={() => activate(item.onClick)}
      >
        <span className={variantClass.label}>
          {label}
          {item.attachIcon}
        </span>
        {item.icon}
      </a>
      <a
        href={side.to}
        className="nav-dropdown-item__icon-link"
        aria-label={sideLabel}
        title={sideLabel}
        onClick={(event) => {
          event.stopPropagation();
          activate(side.onClick);
        }}
      >
        {side.icon}
      </a>
    </div>
  );
}
