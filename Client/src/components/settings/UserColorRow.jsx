import { useState } from "react";
import "./UserColorRow.css";

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function normalizeHexColor(value, fallback = "#9b4d96") {
    if (typeof value === "string" && HEX_COLOR_RE.test(value.trim())) {
        return value.trim().toLowerCase();
    }
    return fallback;
}

export default function UserColorRow({
    user,
    defaultColors = [],
    isSelf = false,
    isBusy = false,
    isSaving = false,
    onSave,
    onClearError,
}) {
    const savedColor = normalizeHexColor(user.color);
    const [draftOverride, setDraftOverride] = useState(null);
    const [justSaved, setJustSaved] = useState(false);

    const draftColor = draftOverride ?? savedColor;
    const isDirty = draftColor !== savedColor;
    const showSavedBadge = !isDirty && justSaved;

    const handleSelectColor = (rawColor) => {
        const nextColor = normalizeHexColor(rawColor, savedColor);
        setDraftOverride(nextColor === savedColor ? null : nextColor);
        if (justSaved) {
            setJustSaved(false);
        }
        onClearError?.();
    };

    const handleReset = () => {
        setDraftOverride(null);
        onClearError?.();
    };

    const handleSave = async () => {
        if (!isDirty || isBusy) return;

        const succeeded = await onSave?.(user.userId, draftColor);
        if (succeeded) {
            setDraftOverride(null);
            setJustSaved(true);
        }
    };

    return (
        <li className="user-color-item">
            <div className="user-color-top">
                <div className="user-color-ident">
                    <span
                        className="user-color-preview"
                        style={{ backgroundColor: draftColor }}
                        aria-hidden="true"
                    />
                    <span className="user-color-name">{user.name}</span>
                    {isSelf && (
                        <span className="badge user-color-self-badge">Tu</span>
                    )}
                </div>

                <code className="user-color-hex">
                    {draftColor.toUpperCase()}
                </code>
            </div>

            <div className="user-color-controls">
                <div className="user-color-presets">
                    <span className="user-color-control-label">
                        Predefiniti:
                    </span>
                    <div
                        className="user-color-swatches"
                        role="group"
                        aria-label={`Colori predefiniti per ${user.name}`}
                    >
                        {defaultColors.map((rawHex) => {
                            const hex = normalizeHexColor(rawHex);
                            const isSelected = draftColor === hex;
                            return (
                                <button
                                    key={hex}
                                    type="button"
                                    className={`user-color-swatch ${
                                        isSelected ? "is-selected" : ""
                                    }`}
                                    style={{ backgroundColor: hex }}
                                    title={hex.toUpperCase()}
                                    aria-label={`Seleziona colore ${hex.toUpperCase()} per ${user.name}`}
                                    aria-pressed={isSelected}
                                    disabled={isBusy}
                                    onClick={() => handleSelectColor(hex)}
                                />
                            );
                        })}
                    </div>
                </div>

                <div className="user-color-picker-row">
                    <label
                        className="user-color-picker-label"
                        htmlFor={`color-picker-${user.userId}`}
                    >
                        <input
                            id={`color-picker-${user.userId}`}
                            type="color"
                            className="user-color-picker-input"
                            value={draftColor}
                            disabled={isBusy}
                            onChange={(e) => handleSelectColor(e.target.value)}
                        />
                        <span>Color picker</span>
                    </label>

                    <div className="user-color-row-actions">
                        {showSavedBadge && (
                            <span className="user-color-saved-pill">
                                Salvato
                            </span>
                        )}

                        {isDirty && (
                            <button
                                type="button"
                                className="b user-color-btn"
                                disabled={isBusy}
                                onClick={handleReset}
                            >
                                Annulla
                            </button>
                        )}

                        <button
                            type="button"
                            className="b primary user-color-btn"
                            disabled={!isDirty || isBusy}
                            onClick={handleSave}
                        >
                            {isSaving ? "Salvataggio..." : "Salva"}
                        </button>
                    </div>
                </div>
            </div>
        </li>
    );
}
