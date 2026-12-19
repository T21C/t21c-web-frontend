// tuf-search: #ImageSelectorPopup #imageSelectorPopup #selectors #imageSelector
import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { toast } from 'react-hot-toast';
import CropperJS from 'cropperjs';
import 'cropperjs/dist/cropper.css';
import { SuperImageCropper } from 'super-image-cropper';
import './ImageSelectorPopup.css';
import { CDN_IMAGE_ACCEPT, isCdnSupportedImageMimeType } from '@/config/constants/cdnImageAccept';
import { Trans, useTranslation } from 'react-i18next';
import { Tooltip } from '@/components/common/display/Tooltip';
import { CloseButton } from '@/components/common/buttons';
import { PopupShell } from '@/components/common/PopupShell';

const ROTATION_HINT_TOOLTIP_ID = 'image-selector-rotation-hint';

const rotationTooltipTransComponents = {
    p: <p />,
    strong: <strong />,
    em: <em />,
    kbd: <kbd />,
    br: <br />,
};

/** True when `src` is an animated/static GIF (CropperJS + SuperImageCropper export path). */
export function isGifImageSrc(src) {
    if (!src || typeof src !== 'string') return false;
    if (src.startsWith('data:image/gif')) return true;
    const path = src.split('?')[0].toLowerCase();
    return path.endsWith('.gif');
}

function pngBytesFromImageSrc(src) {
    if (!src.startsWith('data:image/png') && !src.startsWith('data:image/apng')) return null;
    const comma = src.indexOf(',');
    if (comma < 0 || !src.slice(0, comma).includes(';base64')) return null;
    try {
        const binary = atob(src.slice(comma + 1));
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        return bytes;
    } catch {
        return null;
    }
}

function pngHasActlChunk(bytes) {
    if (!bytes || bytes.length < 8) return false;
    if (bytes[0] !== 0x89 || bytes[1] !== 0x50 || bytes[2] !== 0x4e || bytes[3] !== 0x47) return false;
    let offset = 8;
    while (offset + 8 <= bytes.length) {
        const length = ((bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]) >>> 0;
        const type = String.fromCharCode(bytes[offset + 4], bytes[offset + 5], bytes[offset + 6], bytes[offset + 7]);
        if (type === 'acTL') return true;
        if (type === 'IDAT' || type === 'IEND') return false;
        const next = offset + 12 + length;
        if (next <= offset || next > bytes.length) return false;
        offset = next;
    }
    return false;
}

/** True when `src` is an APNG (PNG with an acTL chunk), including `data:image/png` uploads. */
export function isApngImageSrc(src) {
    if (!src || typeof src !== 'string') return false;
    if (src.startsWith('data:image/apng')) return true;
    const path = src.split('?')[0].toLowerCase();
    if (path.endsWith('.apng')) return true;
    return pngHasActlChunk(pngBytesFromImageSrc(src));
}

async function fileFromImageSrc(src, fileName, mimeType) {
    const response = await fetch(src);
    const blob = await response.blob();
    return new File([blob], fileName, { type: mimeType || blob.type || 'image/png' });
}

const ImageSelectorPopup = ({
    isOpen,
    onClose,
    onSave,
    currentAvatar,
    initialImage,
    mode = 'avatar',
    title,
    outputMimeType = 'image/jpeg',
    outputQuality = 0.95,
    outputMaxWidth,
    outputMaxHeight,
    outputFileName,
    /** `'fixed'` = fixed aspect banner (50/9). `'basic'` = free-aspect banner crop box. */
    cropperVariant = 'fixed',
}) => {
    const { t } = useTranslation('common');
    const [image, setImage] = useState(null);
    const [isLoading, setIsLoading] = useState(false);
    const [rotation, setRotation] = useState(0);
    const [cropperReady, setCropperReady] = useState(false);
    const fileInputRef = useRef(null);
    const cropImageRef = useRef(null);
    const popupShellRef = useRef(null);
    const cropperInstanceRef = useRef(null);
    const rotationTimerRef = useRef(null);
    const pendingRotationRef = useRef(0);
    const lastAppliedRotationRef = useRef(0);

    const isBanner = mode === 'banner';
    const useBasicCropper = cropperVariant === 'basic' && isBanner;
    const fixedAspect = isBanner && !useBasicCropper ? 50 / 9 : 1;

    const popupTitle = title ?? (isBanner ? 'Edit Banner' : 'Edit Profile Picture');
    const resolvedFileName = outputFileName ?? (isBanner ? 'banner.jpg' : 'profile.jpg');

    const isGif = Boolean(image && isGifImageSrc(image));
    const isApng = Boolean(image && isApngImageSrc(image));

    const gifOutputFileName = useMemo(() => {
        if (outputFileName?.toLowerCase().endsWith('.gif')) return outputFileName;
        return isBanner ? 'banner.gif' : 'profile.gif';
    }, [outputFileName, isBanner]);

    const apngOutputFileName = useMemo(() => {
        if (outputFileName?.toLowerCase().endsWith('.png') || outputFileName?.toLowerCase().endsWith('.apng')) {
            return outputFileName;
        }
        return isBanner ? 'banner.png' : 'profile.png';
    }, [outputFileName, isBanner]);

    const getCropperJsOptions = useCallback(() => {
        const base = {
            viewMode: 1,
            dragMode: 'move',
            autoCropArea: 0.85,
            responsive: true,
            restore: false,
            guides: true,
            center: true,
            highlight: false,
            cropBoxMovable: true,
            cropBoxResizable: true,
            toggleDragModeOnDblclick: false,
        };
        if (isBanner && useBasicCropper) {
            return { ...base, autoCropArea: 0.85 };
        }
        if (isBanner && !useBasicCropper) {
            return { ...base, aspectRatio: fixedAspect };
        }
        return { ...base, aspectRatio: 1 };
    }, [isBanner, useBasicCropper, fixedAspect]);

    useEffect(() => {
        if (!isOpen) {
            setCropperReady(false);
            cropperInstanceRef.current?.destroy();
            cropperInstanceRef.current = null;
            return undefined;
        }

        if (!image) {
            setCropperReady(false);
            return undefined;
        }

        const img = cropImageRef.current;
        if (!img) {
            setCropperReady(false);
            return undefined;
        }

        let cancelled = false;

        const boot = () => {
            if (cancelled || !cropImageRef.current) return;
            cropperInstanceRef.current?.destroy();
            cropperInstanceRef.current = null;
            setCropperReady(false);

            const cropper = new CropperJS(cropImageRef.current, {
                ...getCropperJsOptions(),
                ready() {
                    if (cancelled) return;
                    cropper.reset();
                    setCropperReady(true);
                },
            });
            cropperInstanceRef.current = cropper;
        };

        cropperInstanceRef.current?.destroy();
        cropperInstanceRef.current = null;
        setCropperReady(false);

        const scheduleBoot = () => {
            if (cancelled) return;
            requestAnimationFrame(() => {
                if (cancelled) return;
                boot();
            });
        };

        if (img.complete && img.naturalWidth) {
            scheduleBoot();
        } else {
            img.addEventListener('load', scheduleBoot, { once: true });
        }

        return () => {
            cancelled = true;
            img.removeEventListener('load', scheduleBoot);
            cropperInstanceRef.current?.destroy();
            cropperInstanceRef.current = null;
            setCropperReady(false);
        };
    }, [isOpen, image, getCropperJsOptions]);

    /**
     * CropperJS rotates the image around the canvas center. After each rotateTo,
     * pan the canvas so the crop stencil center remains the effective pivot (same
     * point under the crosshair as if rotation used transform-origin on the stencil).
     */
    const applyRotationToCropper = useCallback((newRotation) => {
        const crop = cropperInstanceRef.current;
        if (!crop) return;

        const imgData = crop.getImageData();
        const oldRotation = typeof imgData.rotate === 'number' ? imgData.rotate : 0;
        if (oldRotation === newRotation) {
            lastAppliedRotationRef.current = newRotation;
            return;
        }

        const canvasBefore = crop.getCanvasData();
        const cropBox = crop.getCropBoxData() || {};

        let tx = 0;
        let ty = 0;
        if (
            cropBox.width > 0 &&
            cropBox.height > 0 &&
            canvasBefore.width > 0 &&
            canvasBefore.height > 0
        ) {
            const ix = canvasBefore.left + canvasBefore.width / 2;
            const iy = canvasBefore.top + canvasBefore.height / 2;
            const sx = cropBox.left + cropBox.width / 2;
            const sy = cropBox.top + cropBox.height / 2;
            // create vector from crop box center to image center
            const vx = sx - ix;
            const vy = sy - iy;
            const rad = ((newRotation - oldRotation) * Math.PI) / 180;
            // calculate rotation matrix
            const cos = Math.cos(rad);
            const sin = Math.sin(rad);
            // apply rotation matrix to vector
            const rvx = vx * cos - vy * sin;
            const rvy = vx * sin + vy * cos;
            // calculate difference between original vector and rotated vector
            tx = vx - rvx;
            ty = vy - rvy;
        }
        // rotate the cropper
        crop.rotateTo(newRotation);
        // apply diff translation
        if (tx !== 0 || ty !== 0) {
            const cAfter = crop.getCanvasData();
            crop.setCanvasData({
                left: cAfter.left + tx,
                top: cAfter.top + ty,
            });
        }

        lastAppliedRotationRef.current = newRotation;
    }, []);

    const resetRotation = useCallback(() => {
        setRotation(0);
        pendingRotationRef.current = 0;
        const crop = cropperInstanceRef.current;
        if (crop) {
            applyRotationToCropper(0);
        } else {
            lastAppliedRotationRef.current = 0;
        }
    }, [applyRotationToCropper]);

    useEffect(() => {
        if (!isOpen) {
            setImage(null);
            setCropperReady(false);
            cropperInstanceRef.current?.destroy();
            cropperInstanceRef.current = null;
            return;
        }
        if (initialImage) {
            setImage(initialImage);
            resetRotation();
        } else if (currentAvatar) {
            setImage(currentAvatar);
            resetRotation();
        }
    }, [isOpen, currentAvatar, initialImage, resetRotation]);

    useEffect(() => {
        if (isOpen) {
            resetRotation();
        }
    }, [isOpen, resetRotation]);

    const applyRotation = useCallback((newRotation) => {
        applyRotationToCropper(newRotation);
    }, [applyRotationToCropper]);

    useEffect(() => {
        if (!image) return;

        const pollRotation = () => {
            if (pendingRotationRef.current !== lastAppliedRotationRef.current) {
                applyRotation(pendingRotationRef.current);
            }
        };

        rotationTimerRef.current = setInterval(pollRotation, 50);

        return () => {
            if (rotationTimerRef.current) {
                clearInterval(rotationTimerRef.current);
            }
        };
    }, [image, applyRotation]);

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (!image || !cropperInstanceRef.current) return;

            const step = e.shiftKey && e.ctrlKey ? 1 : e.shiftKey ? 10 : 1;
            let newRotation = rotation;

            if (e.key === 'ArrowLeft') {
                newRotation = Math.max(-180, rotation - step);
            } else if (e.key === 'ArrowRight') {
                newRotation = Math.min(180, rotation + step);
            } else {
                return;
            }

            setRotation(newRotation);
            pendingRotationRef.current = newRotation;
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [image, rotation]);

    useEffect(() => {
        if (!isOpen || !image) return undefined;
        const el = popupShellRef.current;
        if (!el) return undefined;

        const onWheel = (e) => {
            if (!e.shiftKey) return;
            if (!cropperInstanceRef.current) return;
            e.preventDefault();
            e.stopImmediatePropagation();

            let dy = e.deltaY;
            if (e.deltaMode === 1) dy *= 14;
            else if (e.deltaMode === 2) dy *= 22;

            const sensitivity = 0.08;
            const maxStep = e.ctrlKey ? 1 : 10;
            let delta = -dy * sensitivity;
            delta = Math.max(-maxStep, Math.min(maxStep, delta));

            setRotation((prev) => {
                const next = Math.max(-180, Math.min(180, Math.round(prev + delta)));
                pendingRotationRef.current = next;
                return next;
            });
        };

        el.addEventListener('wheel', onWheel, { capture: true, passive: false });
        return () => el.removeEventListener('wheel', onWheel, { capture: true });
    }, [isOpen, image]);

    const handleFileSelect = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        if (!isCdnSupportedImageMimeType(file.type)) {
            toast.error('Invalid file type. Please upload a JPEG, PNG, WebP, GIF, or SVG image.');
            return;
        }

        const reader = new FileReader();
        reader.onload = () => {
            setImage(reader.result);
            resetRotation();
        };
        reader.readAsDataURL(file);
    };

    const handleRotationChange = (e) => {
        const newRotation = parseInt(e.target.value, 10);
        setRotation(newRotation);
        pendingRotationRef.current = newRotation;
    };

    const handleSave = async () => {
        if (!cropperInstanceRef.current) return;

        setIsLoading(true);
        try {
            if (isGif) {
                const superIc = new SuperImageCropper();
                const out = await superIc.crop({
                    cropperInstance: cropperInstanceRef.current,
                    outputType: 'blob',
                });
                if (!(out instanceof Blob)) {
                    throw new Error('Unexpected crop output');
                }
                const file = new File([out], gifOutputFileName, { type: 'image/gif' });
                await onSave(file);
                onClose();
                return;
            }

            if (isApng) {
                const file = await fileFromImageSrc(image, apngOutputFileName, 'image/png');
                await onSave(file);
                onClose();
                return;
            }

            const canvasOpts = {};
            if (typeof outputMaxWidth === 'number' && outputMaxWidth > 0) {
                canvasOpts.maxWidth = outputMaxWidth;
            }
            if (typeof outputMaxHeight === 'number' && outputMaxHeight > 0) {
                canvasOpts.maxHeight = outputMaxHeight;
            }
            if (!isBanner && mode === 'avatar') {
                canvasOpts.rounded = true;
            }

            const canvas = cropperInstanceRef.current.getCroppedCanvas(canvasOpts);
            if (!canvas) {
                throw new Error('Failed to get cropped canvas');
            }

            const blobQuality =
                outputMimeType === 'image/jpeg' || outputMimeType === 'image/webp'
                    ? outputQuality
                    : undefined;
            const blob = await new Promise(resolve =>
                canvas.toBlob(resolve, outputMimeType, blobQuality),
            );

            const file = new File([blob], resolvedFileName, { type: outputMimeType });

            await onSave(file);
            onClose();
        } catch {
            toast.error('Failed to process image');
        } finally {
            setIsLoading(false);
        }
    };

    if (!isOpen) return null;

    const avatarCircle = !isBanner && mode === 'avatar';

    return (
        <PopupShell
            onClose={onClose}
            overlayClassName="image-selector-popup-overlay"
            panelClassName={`image-selector-popup image-selector-popup--${mode}${useBasicCropper ? ' image-selector-popup--banner-basic' : ''}`}
            overlayProps={{ ref: popupShellRef }}
            when={isOpen}
        >
                <div className="image-selector-popup-header">
                    <h2>{popupTitle}</h2>
                    <CloseButton variant="inline" onClick={onClose} aria-label={t('buttons.close', { ns: 'common' })} />
                </div>

                <div className="image-selector-popup-content">
                    <div
                        className={`cropper-container cropper-container--${mode}${useBasicCropper ? ' cropper-container--basic' : ''}`}
                    >
                        {image ? (
                            <div
                                className={`image-selector-popup__cropper-wrap${avatarCircle ? ' image-selector-popup__cropper-wrap--avatar-circle' : ''}`}
                            >
                                <img
                                    ref={cropImageRef}
                                    key={image}
                                    src={image}
                                    alt=""
                                    className="image-selector-popup__cropper-img"
                                    crossOrigin={image.startsWith('http') ? 'anonymous' : undefined}
                                />
                            </div>
                        ) : (
                            <div className="upload-placeholder" onClick={() => fileInputRef.current?.click()}>
                                <i className="fas fa-cloud-upload-alt"></i>
                                <span>Click to upload image</span>
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept={CDN_IMAGE_ACCEPT}
                                    onChange={handleFileSelect}
                                    style={{ display: 'none' }}
                                />
                            </div>
                        )}
                    </div>
                </div>

                <div className="image-selector-popup-footer">
                    {image && (
                        <div className="rotation-control">
                            <Tooltip id={ROTATION_HINT_TOOLTIP_ID} place="top" noArrow className="image-selector-popup__rotation-tooltip">
                                <Trans
                                    ns="common"
                                    i18nKey="imageSelector.rotationHintTooltip"
                                    components={rotationTooltipTransComponents}
                                />
                            </Tooltip>
                            <label htmlFor="rotation">
                                Rotation: {rotation}°{' '}
                                <span
                                    className="rotation-hint"
                                    data-tooltip-id={ROTATION_HINT_TOOLTIP_ID}
                                    tabIndex={0}
                                    role="note"
                                >
                                    (Shift+wheel)
                                </span>
                            </label>
                            <input
                                type="range"
                                id="rotation"
                                min="-180"
                                max="180"
                                value={rotation}
                                onChange={handleRotationChange}
                                className="rotation-slider"
                            />
                        </div>
                    )}
                    <div className="footer-buttons">
                        <button className="cancel-button btn-fill-ghost" onClick={onClose}>
                            Cancel
                        </button>
                        <button
                            className="save-button btn-fill-primary"
                            onClick={handleSave}
                            disabled={!image || isLoading || !cropperReady}
                        >
                            {isLoading ? 'Saving...' : 'Save Changes'}
                        </button>
                    </div>
                </div>
        </PopupShell>
    );
};

export default ImageSelectorPopup;
