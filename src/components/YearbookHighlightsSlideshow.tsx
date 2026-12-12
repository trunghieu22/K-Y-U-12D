import React, { useEffect, useMemo, useState } from 'react';
import { DrivePhotoEntry } from '../data/driveGallery';
import {
  LetterItem,
  MemberItem,
  NoteItem,
  PhotoItem,
  TimelineItem,
} from '../data/yearbookData';
import { cdText, fmtD, prefersReducedMotion, relTime } from '../utils/soundAndEffects';
import { SmartImg } from './SmartImg';

interface YearbookHighlightsSlideshowProps {
  allPhotos: PhotoItem[];
  drivePhotos: DrivePhotoEntry[];
  members: MemberItem[];
  timelineItems: TimelineItem[];
  allNotes: NoteItem[];
  allLetters: LetterItem[];
  now: number;
  unlockAt: number;
  isAdmin: boolean;
  onOpenPhoto: (photoId: string) => void;
  onOpenDrivePhoto?: (driveIndex: number) => void;
}

interface HighlightSlide {
  id: string;
  kicker: string;
  title: string;
  subtitle: string;
  anchor: string;
  anchorLabel: string;
  stats: { value: string; label: string }[];
  featuredPhoto?: { id?: string; driveIndex?: number; src: string; meta: string } | null;
  secondaryPhotos?: { id?: string; driveIndex?: number; src: string; label: string }[];
  quoteCards?: { who: string; text: string; extra?: string; color?: string }[];
  milestones?: { date: string; title: string; desc: string }[];
  people?: { name: string; role: string; avatarUrl: string; quote: string }[];
}

export function YearbookHighlightsSlideshow({
  allPhotos,
  drivePhotos,
  members,
  timelineItems,
  allNotes,
  allLetters,
  now,
  unlockAt,
  isAdmin,
  onOpenPhoto,
  onOpenDrivePhoto,
}: YearbookHighlightsSlideshowProps) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [theaterOpen, setTheaterOpen] = useState(false);
  const [brokenUrls, setBrokenUrls] = useState<Set<string>>(new Set());

  const rm = prefersReducedMotion();
  const isLockedForUser = !isAdmin && now < unlockAt;

  useEffect(() => {
    if (isLockedForUser && theaterOpen) {
      setTheaterOpen(false);
    }
  }, [isLockedForUser, theaterOpen]);

  const slides = useMemo<HighlightSlide[]>(() => {
    const userPhotos = allPhotos.filter((p) => !p.seed);
    const totalUserPhotoLoves = userPhotos.reduce((sum, p) => sum + p.lovesCount, 0);

    const sortedUserPhotos = [...userPhotos].sort((a, b) => {
      const loveDiff = b.lovesCount - a.lovesCount;
      if (loveDiff !== 0) return loveDiff;
      return b.ts - a.ts;
    });

    const filledMembers = members.filter(
      (m) =>
        m.inFirestore &&
        Boolean(
          m.n.trim() ||
            m.k.trim() ||
            m.r.trim() ||
            m.q.trim() ||
            m.st.trim() ||
            m.avatarUrl.trim(),
        ),
    );

    const userTimeline = timelineItems.filter((t) => !t.seed);
    const userNotes = allNotes.filter((n) => !n.seed);
    const userLetters = allLetters.filter((l) => !l.seed);
    const totalUserNoteLoves = userNotes.reduce((sum, n) => sum + n.lovesCount, 0);

    const topNotes = [...userNotes]
      .sort((a, b) => b.lovesCount - a.lovesCount || b.ts - a.ts)
      .slice(0, 4);

    const readyLettersCount = userLetters.filter((l) => l.opened || now >= l.openAt).length;
    const lockedLettersCount = Math.max(0, userLetters.length - readyLettersCount);

    const hasAnyUserContent =
      userPhotos.length > 0 ||
      filledMembers.length > 0 ||
      userTimeline.length > 0 ||
      userNotes.length > 0 ||
      userLetters.length > 0;

    const leadCollective = drivePhotos[0] || null;
    const extraCollectives = drivePhotos.slice(1, 4).map((dp, idx) => ({
      driveIndex: idx + 1,
      src: dp.src,
      label: `Ảnh tập thể #${idx + 2}`,
    }));

    if (!hasAnyUserContent) {
      return [
        {
          id: 'collective_only',
          kicker: 'Tổng kết năm học · Ảnh tập thể lớp 12D',
          title: 'Ảnh tập thể lớp 12D · THPT Quang Hà',
          subtitle:
            'Hiện tại chưa có dữ liệu nào được thành viên tải lên — phần tổng kết chỉ hiển thị bộ ảnh tập thể của lớp 12D.',
          anchor: '#phongtrungbay',
          anchorLabel: 'Xem Phòng trưng bày',
          stats: [
            {
              value: String(drivePhotos.length),
              label: 'ảnh tập thể lớp 12D',
            },
          ],
          featuredPhoto: leadCollective
            ? {
                driveIndex: 0,
                src: leadCollective.src,
                meta: `Ảnh tập thể lớp 12D · 1 / ${drivePhotos.length}`,
              }
            : null,
          secondaryPhotos: extraCollectives,
        },
      ];
    }

    const overviewStats: { value: string; label: string }[] = [
      {
        value: String(drivePhotos.length),
        label: 'ảnh tập thể lớp 12D',
      },
    ];
    if (userPhotos.length > 0) {
      overviewStats.push({
        value: String(userPhotos.length),
        label: 'ảnh thành viên đã đăng',
      });
    }
    if (filledMembers.length > 0) {
      overviewStats.push({
        value: String(filledMembers.length),
        label: 'gương mặt đã cập nhật',
      });
    }
    if (userTimeline.length > 0) {
      overviewStats.push({
        value: String(userTimeline.length),
        label: 'cột mốc đã thêm',
      });
    }
    if (userNotes.length + userLetters.length > 0) {
      overviewStats.push({
        value: String(userNotes.length + userLetters.length),
        label: 'lưu bút & thư đã gửi',
      });
    }

    const leadHighlight = sortedUserPhotos[0] || null;

    const list: HighlightSlide[] = [
      {
        id: 'overview',
        kicker: 'Tổng kết năm học · 2026 — 2027',
        title: 'Những mảnh ghép do chính thành viên 12D đóng góp',
        subtitle:
          'Tổng hợp toàn bộ ảnh tập thể cùng những bức ảnh, gương mặt, cột mốc và lời nhắn mà các thành viên đã đăng tải lên trang kỷ yếu.',
        anchor: '#album',
        anchorLabel: 'Mở kho ảnh',
        stats: overviewStats,
        featuredPhoto: leadHighlight
          ? {
              id: leadHighlight.id,
              src: leadHighlight.src,
              meta:
                leadHighlight.cap ||
                `${leadHighlight.album} · ${relTime(leadHighlight.ts, now)}`,
            }
          : leadCollective
            ? {
                driveIndex: 0,
                src: leadCollective.src,
                meta: 'Ảnh tập thể lớp 12D',
              }
            : null,
        secondaryPhotos:
          sortedUserPhotos.length > 0
            ? sortedUserPhotos.slice(0, 3).map((p) => ({
                id: p.id,
                src: p.src,
                label: p.album,
              }))
            : extraCollectives,
      },
    ];

    if (userPhotos.length > 0) {
      list.push({
        id: 'photos',
        kicker: 'Điểm sáng · Kho ảnh thành viên đăng lên',
        title: `${userPhotos.length} bức ảnh kỷ niệm được chia sẻ trong kho ảnh`,
        subtitle: `Các thành viên đã đăng ${userPhotos.length} khung hình và thả ${totalUserPhotoLoves} lượt tim bên cạnh bộ ${drivePhotos.length} ảnh tập thể của lớp.`,
        anchor: '#album',
        anchorLabel: 'Xem Kho ảnh',
        stats: [
          { value: String(userPhotos.length), label: 'ảnh thành viên đã đăng' },
          { value: String(totalUserPhotoLoves), label: 'lượt tim đã thả' },
          { value: String(drivePhotos.length), label: 'ảnh tập thể 12D' },
        ],
        featuredPhoto: sortedUserPhotos[0]
          ? {
              id: sortedUserPhotos[0].id,
              src: sortedUserPhotos[0].src,
              meta: `${sortedUserPhotos[0].lovesCount} tim · ${sortedUserPhotos[0].album}`,
            }
          : null,
        secondaryPhotos: sortedUserPhotos.slice(0, 4).map((p) => ({
          id: p.id,
          src: p.src,
          label: `${p.lovesCount} tim`,
        })),
      });
    }

    if (userTimeline.length > 0) {
      list.push({
        id: 'timeline',
        kicker: 'Điểm sáng · Chuyến tàu thanh xuân',
        title: `${userTimeline.length} cột mốc đã được thêm vào hành trình`,
        subtitle:
          'Những cột mốc mới do tập thể bổ sung để lưu giữ hành trình năm cuối cấp.',
        anchor: '#hanhtrinh',
        anchorLabel: 'Xem Chuyến tàu thanh xuân',
        stats: [{ value: String(userTimeline.length), label: 'cột mốc đã thêm' }],
        milestones: userTimeline.slice(-4).map((m) => ({
          date: m.date,
          title: m.title,
          desc: m.desc,
        })),
      });
    }

    if (userNotes.length > 0 || userLetters.length > 0) {
      list.push({
        id: 'notes_letters',
        kicker: 'Điểm sáng · Trang giấy nhớ & Gửi tương lai',
        title: `${userNotes.length} dòng lưu bút & ${userLetters.length} lá thư gửi tương lai`,
        subtitle:
          userNotes.length > 0
            ? `Tường lưu bút đã nhận ${totalUserNoteLoves} lượt tim; hộp thư thời gian đang lưu ${lockedLettersCount} thư niêm phong và ${readyLettersCount} thư đã mở.`
            : `Hộp thư thời gian đang lưu ${lockedLettersCount} thư niêm phong và ${readyLettersCount} thư đã mở.`,
        anchor: '#luubut',
        anchorLabel: 'Mở Trang giấy nhớ & Gửi tương lai',
        stats: [
          ...(userNotes.length > 0
            ? [
                { value: String(userNotes.length), label: 'lưu bút đã viết' },
                { value: String(totalUserNoteLoves), label: 'lượt tim lưu bút' },
              ]
            : []),
          ...(userLetters.length > 0
            ? [{ value: String(userLetters.length), label: 'lá thư thời gian' }]
            : []),
        ],
        quoteCards:
          topNotes.length > 0
            ? topNotes.map((n) => ({
                who: n.who,
                text: n.msg,
                extra: `${n.lovesCount} tim · ${relTime(n.ts, now)}`,
                color: n.c,
              }))
            : userLetters.slice(0, 3).map((l) => ({
                who: l.who,
                text: l.opened ? l.msg : `Thư niêm phong — hẹn mở vào ${fmtD(l.openAt)}`,
                extra: l.opened ? 'Đã mở' : 'Đang giữ kín bằng sáp đỏ',
              })),
      });
    }

    if (filledMembers.length > 0) {
      list.push({
        id: 'people',
        kicker: 'Điểm sáng · Gương mặt 12D',
        title: `${filledMembers.length} thành viên đã điền hồ sơ gương mặt`,
        subtitle:
          'Những chân dung, biệt danh và câu nói dấu ấn do chính các bạn cập nhật trên trang kỷ yếu.',
        anchor: '#thanhvien',
        anchorLabel: 'Xem mục Gương mặt',
        stats: [{ value: String(filledMembers.length), label: 'gương mặt đã cập nhật' }],
        people: filledMembers.slice(0, 4).map((m) => ({
          name: m.n || m.k || `Thành viên ${m.index + 1}`,
          role: m.r || 'Thành viên 12D',
          avatarUrl: m.avatarUrl,
          quote: m.q || m.st || 'Thanh xuân rực rỡ cùng 12D.',
        })),
      });
    }

    return list;
  }, [allPhotos, drivePhotos, members, timelineItems, allNotes, allLetters, now]);

  const safeIdx = slides.length > 0 ? slideIdx % slides.length : 0;
  const current = slides[safeIdx];

  useEffect(() => {
    if (isLockedForUser || !playing || rm || slides.length <= 1) return;
    const t = window.setInterval(() => {
      setSlideIdx((i) => (i + 1) % slides.length);
    }, 6500);
    return () => window.clearInterval(t);
  }, [isLockedForUser, playing, rm, slides.length]);

  useEffect(() => {
    if (!theaterOpen || isLockedForUser) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTheaterOpen(false);
      else if (e.key === 'ArrowLeft' && slides.length > 1) {
        setSlideIdx((i) => (i - 1 + slides.length) % slides.length);
      } else if (e.key === 'ArrowRight' && slides.length > 1) {
        setSlideIdx((i) => (i + 1) % slides.length);
      } else if (e.key === ' ' && slides.length > 1) {
        e.preventDefault();
        setPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [theaterOpen, isLockedForUser, slides.length]);

  const markBroken = (src: string) => {
    setBrokenUrls((prev) => new Set(prev).add(src));
  };

  const handlePhotoSelect = (
    item: { id?: string; driveIndex?: number } | null | undefined,
    inTheater: boolean,
  ) => {
    if (!item) return;
    if (item.id) {
      if (inTheater) setTheaterOpen(false);
      onOpenPhoto(item.id);
    } else if (typeof item.driveIndex === 'number' && onOpenDrivePhoto) {
      if (inTheater) setTheaterOpen(false);
      onOpenDrivePhoto(item.driveIndex);
    }
  };

  const renderSlideBody = (inTheater: boolean) => (
    <div className={`hl-stage ${inTheater ? 'hl-stage-theater' : ''}`}>
      <div className="hl-top-bar">
        <span className="hl-kicker">{current.kicker}</span>
        <div className="hl-top-right">
          {isAdmin && now < unlockAt && (
            <span className="hl-admin-preview-badge">
              Admin xem trước · Mở khóa công khai {fmtD(unlockAt)}
            </span>
          )}
          <span className="hl-counter">
            {String(safeIdx + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
          </span>
        </div>
      </div>

      <div className="hl-grid">
        <div className="hl-main">
          <h3>{current.title}</h3>
          <p className="hl-sub">{current.subtitle}</p>

          <div className="hl-stats">
            {current.stats.map((st, idx) => (
              <div key={idx} className="hl-stat">
                <b>{st.value}</b>
                <span>{st.label}</span>
              </div>
            ))}
          </div>

          <div className="hl-cta-row">
            <a
              href={current.anchor}
              className="btn btn-sun btn-sm"
              onClick={() => {
                if (inTheater) setTheaterOpen(false);
              }}
            >
              {current.anchorLabel} →
            </a>
          </div>
        </div>

        <div className="hl-visual">
          {current.featuredPhoto && !brokenUrls.has(current.featuredPhoto.src) && (
            <div className="hl-photo-showcase">
              <button
                type="button"
                className="hl-hero-card"
                onClick={() => handlePhotoSelect(current.featuredPhoto, inTheater)}
              >
                <SmartImg
                  src={current.featuredPhoto.src}
                  alt="Khoảnh khắc nổi bật lớp 12D"
                  referrerPolicy="no-referrer"
                  onError={() => markBroken(current.featuredPhoto!.src)}
                />
                <span className="hl-hero-meta">{current.featuredPhoto.meta}</span>
              </button>
              {current.secondaryPhotos && current.secondaryPhotos.length > 0 && (
                <div className="hl-thumb-strip">
                  {current.secondaryPhotos.map((sp, i) =>
                    !brokenUrls.has(sp.src) ? (
                      <button
                        key={sp.id || `drv-${sp.driveIndex ?? i}`}
                        type="button"
                        className="hl-mini-thumb"
                        onClick={() => handlePhotoSelect(sp, inTheater)}
                      >
                        <SmartImg
                          src={sp.src}
                          alt={sp.label}
                          referrerPolicy="no-referrer"
                          onError={() => markBroken(sp.src)}
                        />
                        <span>{sp.label}</span>
                      </button>
                    ) : null,
                  )}
                </div>
              )}
            </div>
          )}

          {current.milestones && (
            <div className="hl-list-cards">
              {current.milestones.map((ms, i) => (
                <div key={i} className="hl-milestone-card">
                  <span className="hl-ms-date">{ms.date}</span>
                  <h4>{ms.title}</h4>
                  <p>{ms.desc}</p>
                </div>
              ))}
            </div>
          )}

          {current.quoteCards && (
            <div className="hl-list-cards">
              {current.quoteCards.map((q, i) => (
                <div key={i} className="hl-quote-card">
                  <p className="hl-q-msg">“{q.text}”</p>
                  <div className="hl-q-foot">
                    <b>— {q.who}</b>
                    {q.extra && <span>{q.extra}</span>}
                  </div>
                </div>
              ))}
            </div>
          )}

          {current.people && (
            <div className="hl-people-cards">
              {current.people.map((person, i) => (
                <div key={i} className="hl-person-card">
                  {person.avatarUrl && !brokenUrls.has(person.avatarUrl) ? (
                    <SmartImg
                      src={person.avatarUrl}
                      alt={person.name}
                      referrerPolicy="no-referrer"
                      onError={() => markBroken(person.avatarUrl)}
                    />
                  ) : (
                    <span className="hl-person-fb">{person.name.slice(0, 1).toUpperCase()}</span>
                  )}
                  <div className="hl-person-info">
                    <b>{person.name}</b>
                    <small>{person.role}</small>
                    <p>“{person.quote}”</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="hl-controls">
        <div className="hl-dots" role="tablist" aria-label="Các trang tổng kết năm học">
          {slides.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={idx === safeIdx}
              aria-label={`Trang tổng kết ${idx + 1}: ${s.title}`}
              className={`hl-dot ${idx === safeIdx ? 'active' : ''}`}
              onClick={() => setSlideIdx(idx)}
            />
          ))}
        </div>

        <div className="hl-ctrl-btns">
          {slides.length > 1 && (
            <>
              <button
                type="button"
                className="hl-btn"
                aria-label="Trang trước"
                onClick={() => setSlideIdx((i) => (i - 1 + slides.length) % slides.length)}
              >
                ‹
              </button>
              <button
                type="button"
                className={`hl-btn hl-play ${playing ? 'on' : ''}`}
                onClick={() => setPlaying((p) => !p)}
              >
                {playing ? '❚❚ Tạm dừng' : '▶ Tự động chiếu'}
              </button>
              <button
                type="button"
                className="hl-btn"
                aria-label="Trang tiếp theo"
                onClick={() => setSlideIdx((i) => (i + 1) % slides.length)}
              >
                ›
              </button>
            </>
          )}
          {!inTheater ? (
            <button
              type="button"
              className="hl-btn"
              onClick={() => setTheaterOpen(true)}
            >
              ⛶ Toàn màn hình
            </button>
          ) : (
            <button
              type="button"
              className="hl-btn"
              onClick={() => setTheaterOpen(false)}
            >
              ✕ Thu nhỏ
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <section id="tongket" className="sec hl-sec">
        <div className="wrap">
          <div className="sec-head rv">
            <span className="sec-kick">06 · Bản tổng kết cuối năm</span>
            <h2>
              Trình chiếu <em>điểm nổi bật</em> lớp 12D
            </h2>
            <p>
              Toàn bộ những khoảnh khắc, cột mốc, gương mặt và lời nhắn do các thành viên đăng tải
              — tổng hợp thành bản trình chiếu tổng kết cuối năm học.
            </p>
          </div>

          <div className="hl-shell rv">
            {isLockedForUser ? (
              <div className="hl-locked-card" role="status" aria-live="polite">
                <div className="hl-lock-icon" aria-hidden="true">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                </div>
                <span className="hl-kicker">06 · Bản tổng kết cuối năm</span>
                <h3>Chưa mở khóa</h3>
                <p>
                  Phần tổng kết cuối năm hiện đang được khóa và sẽ tự động mở khóa vào ngày{' '}
                  <b>{fmtD(unlockAt)}</b>.
                </p>
                <div className="hl-lock-cd">{cdText(unlockAt, now)}</div>
              </div>
            ) : (
              renderSlideBody(false)
            )}
          </div>
        </div>
      </section>

      {theaterOpen && !isLockedForUser && (
        <div
          id="hlTheater"
          className="open"
          role="dialog"
          aria-modal="true"
          aria-label="Trình chiếu tổng kết cuối năm toàn màn hình"
          onClick={(e) => {
            if (e.target === e.currentTarget) setTheaterOpen(false);
          }}
        >
          <div className="hl-theater-in">{renderSlideBody(true)}</div>
        </div>
      )}
    </>
  );
}
