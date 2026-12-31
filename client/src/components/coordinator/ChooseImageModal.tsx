import {useMemo, useRef, useState, type DragEvent, type ChangeEvent} from 'react';
import {CloudUpload, Search, Check, Loader2} from 'lucide-react';
import {Modal} from '../ui/Modal';
import {
  COVER_CATEGORIES,
  COVER_LIBRARY,
  renderGradientCoverToDataUrl,
  type CoverCategory,
  type CoverOption,
} from '../../lib/coverLibrary';
import {
  COVER_IMAGE_MAX_BYTES,
  formatDataUrlSizeKb,
  resizeImageToDataUrl,
} from '../../lib/imageResize';

interface ChooseImageModalProps {
  open: boolean;
  selectedImage: string;
  onClose: () => void;
  onSelect: (imageValue: string, label: string) => void;
}

/**
 * Pixel-faithful "Choose image" modal matching the VolunteerHub reference design:
 * dashed 1:1 drag-and-drop upload box (client-side resized under 300 KB), search bar,
 * left category sidebar, and 4-column square gallery using local photos + generated gradients.
 */
export function ChooseImageModal({
  open,
  selectedImage,
  onClose,
  onSelect,
}: ChooseImageModalProps) {
  const [selectedCategory, setSelectedCategory] = useState<CoverCategory>('Featured');
  const [searchQuery, setSearchQuery] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filteredCovers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return COVER_LIBRARY.filter((cover) => {
      const matchCat =
        selectedCategory === 'Featured'
          ? Boolean(cover.featured) || q.length > 0
          : cover.category === selectedCategory;
      const matchQuery =
        !q ||
        cover.title.toLowerCase().includes(q) ||
        cover.category.toLowerCase().includes(q);
      return matchCat && matchQuery;
    });
  }, [selectedCategory, searchQuery]);

  const handleFile = async (file: File | undefined | null) => {
    if (!file) return;
    setUploadError('');
    setIsProcessing(true);
    try {
      const dataUrl = await resizeImageToDataUrl(file, {
        maxDimension: 720,
        maxBytes: COVER_IMAGE_MAX_BYTES,
        cropSquare: true,
        label: 'Cover image',
      });
      setSelectedOptionId(null);
      onSelect(dataUrl, `Uploaded (${formatDataUrlSizeKb(dataUrl)})`);
      onClose();
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Could not process the selected image.',
      );
    } finally {
      setIsProcessing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    void handleFile(e.target.files?.[0]);
  };

  const handleDragOver = (e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    setIsDragging(false);
    void handleFile(e.dataTransfer.files?.[0]);
  };

  const handleChooseOption = (option: CoverOption) => {
    setUploadError('');
    setSelectedOptionId(option.id);
    if (option.kind === 'photo' && option.src) {
      onSelect(option.src, option.title);
      onClose();
      return;
    }
    const dataUrl = renderGradientCoverToDataUrl(option);
    onSelect(dataUrl, option.title);
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Choose image" maxWidthClass="max-w-4xl">
      <div className="-mx-6 -mb-6 flex flex-col">
        {/* Top Dashed Upload Box + Search */}
        <div className="px-6 pb-4 flex flex-col gap-3.5 border-b border-[#E2E8F0]">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="sr-only"
            onChange={handleFileInputChange}
            aria-label="Upload cover image"
          />

          <button
            type="button"
            disabled={isProcessing}
            onClick={() => fileInputRef.current?.click()}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`w-full rounded-2xl border-2 border-dashed py-6 px-4 flex flex-col items-center justify-center gap-1.5 text-center transition-colors cursor-pointer disabled:opacity-60 ${
              isDragging
                ? 'border-[#1D4ED8] bg-[#DBEAFE]'
                : 'border-[#C9D6EA] bg-[#EAF4FF]/60 hover:border-[#1D4ED8] hover:bg-[#EAF4FF]'
            }`}
          >
            {isProcessing ? (
              <Loader2 className="w-7 h-7 text-[#1D4ED8] animate-spin" aria-hidden="true" />
            ) : (
              <CloudUpload className="w-7 h-7 text-[#1D4ED8]" aria-hidden="true" />
            )}
            <span className="font-label text-sm font-semibold text-[#07122E]">
              {isProcessing
                ? 'Resizing image under 300 KB…'
                : 'Drag & drop or click here to upload.'}
            </span>
            <span className="font-body text-xs sm:text-sm text-[#5B6B8C]">
              Or choose an image below. The ideal aspect ratio is 1:1 (auto-resized under 300 KB)
            </span>
          </button>

          {uploadError ? (
            <p role="alert" className="font-label text-xs font-medium text-[#B91C1C]">
              {uploadError}
            </p>
          ) : null}

          <div className="relative">
            <Search
              className="w-4 h-4 text-[#5B6B8C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search for more photos"
              aria-label="Search for more photos"
              className="w-full rounded-full bg-[#EAF4FF]/60 border border-[#C9D6EA] pl-10 pr-4 py-2 font-body text-sm text-[#0B1D4D] placeholder:text-[#5B6B8C] focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/20"
            />
          </div>
        </div>

        {/* Bottom Split: Left Categories + Right 4-Column Square Grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 min-h-[340px] max-h-[430px] overflow-hidden rounded-b-3xl">
          <aside
            aria-label="Image categories"
            className="md:col-span-3 border-b md:border-b-0 md:border-r border-[#E2E8F0] p-3 flex flex-row md:flex-col gap-1 overflow-x-auto md:overflow-y-auto bg-[#F8FBFF]"
          >
            {COVER_CATEGORIES.map((category) => {
              const active = category === selectedCategory;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`rounded-full px-3.5 py-2 font-label text-xs font-semibold text-left shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0B1D4D] text-white shadow-sm'
                      : 'text-[#5B6B8C] hover:text-[#0B1D4D] hover:bg-[#EAF4FF]'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </aside>

          <div className="md:col-span-9 min-w-0 p-4 overflow-y-auto bg-white">
            {filteredCovers.length === 0 ? (
              <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center gap-2 p-6">
                <p className="font-title text-sm font-semibold text-[#0B1D4D]">
                  No covers match &ldquo;{searchQuery}&rdquo;
                </p>
                <p className="font-body text-xs text-[#5B6B8C]">
                  Try another category or upload your own square photo above.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 min-w-0">
                {filteredCovers.map((cover) => {
                  const isSelected =
                    (cover.kind === 'photo' && cover.src === selectedImage) ||
                    cover.id === selectedOptionId;

                  return (
                    <button
                      key={cover.id}
                      type="button"
                      onClick={() => handleChooseOption(cover)}
                      aria-label={`Select ${cover.title}`}
                      className={`group relative aspect-square min-w-0 w-full rounded-2xl overflow-hidden border transition-all cursor-pointer ${
                        isSelected
                          ? 'ring-2 ring-[#1D4ED8] border-[#1D4ED8]'
                          : 'border-[#C9D6EA] hover:border-[#1D4ED8]/70'
                      }`}
                    >
                      {cover.kind === 'photo' && cover.src ? (
                        <img
                          src={cover.src}
                          alt={cover.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div
                          className="w-full h-full flex flex-col items-center justify-center gap-1.5 group-hover:scale-105 transition-transform duration-300"
                          style={{background: cover.gradient}}
                        >
                          <span className="w-10 h-10 rounded-full bg-white/20 border border-white/40 flex items-center justify-center font-display text-sm font-bold text-white tracking-wider">
                            VH
                          </span>
                          <span className="font-label text-[10px] font-semibold uppercase tracking-widest text-white/75">
                            {cover.accentLabel || cover.category}
                          </span>
                        </div>
                      )}

                      {isSelected ? (
                        <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-[#1D4ED8] text-white flex items-center justify-center shadow-sm">
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        </span>
                      ) : null}

                      <div className="absolute inset-x-0 bottom-0 min-w-0 bg-gradient-to-t from-[#07122E]/90 via-[#07122E]/55 to-transparent pt-6 pb-2 px-2.5 text-left">
                        <span className="font-label text-xs font-medium text-white block truncate">
                          {cover.title}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
