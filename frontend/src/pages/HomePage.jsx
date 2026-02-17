import { useEffect } from 'react';
import Header from '../components/Header';
import Banner from '../components/Banner';
import ClientLogo from '../components/ClientLogo';
import AboutUs from '../components/AboutUs';
import LiveStreams from '../components/LiveStreams';
import LatestWar from '../components/LatestWar';
import GalleryPart from '../components/GalleryPart';
import UpcomingWar from '../components/UpcomingWar';
import PricingPart from '../components/PricingPart';
import Footer from '../components/Footer';

export default function HomePage() {
  useEffect(() => {
    const $ = window.$ || window.jQuery;
    if (!$) return;

    const runTemplateInits = () => {
      const clientLogo = $('.client_logo_slider');
      if (clientLogo.length) {
        try {
          clientLogo.owlCarousel({
            items: 6,
            loop: true,
            responsive: {
              0: { items: 3, margin: 15 },
              600: { items: 3, margin: 15 },
              991: { items: 5, margin: 15 },
              1200: { items: 6, margin: 15 },
            },
          });
        } catch (e) {
          // owlCarousel not loaded yet
        }
      }

      const liveStreams = $('.live_stareams_slide');
      if (liveStreams.length) {
        try {
          liveStreams.owlCarousel({
            items: 2,
            loop: true,
            dots: false,
            autoplay: true,
            autoplayHoverPause: true,
            autoplayTimeout: 5000,
            nav: true,
            navText: [
              '<i class="fas fa-caret-left"></i>',
              '<i class="fas fa-caret-right"></i>',
            ],
            margin: 15,
            responsive: {
              0: { items: 1, margin: 15 },
              600: { items: 1, margin: 15 },
              991: { items: 1, margin: 15 },
              1200: { items: 2, margin: 15 },
            },
          });
        } catch (e) {}
      }

      const grid = $('.grid');
      if (grid.length && typeof grid.masonry === 'function') {
        grid.masonry({
          itemSelector: '.grid-item',
          columnWidth: '.grid-sizer',
          percentPosition: true,
        });
      }

      const imgGal = $('.img-gal, .popup-youtube');
      if (imgGal.length && typeof $.fn.magnificPopup === 'function') {
        imgGal.magnificPopup({
          type: 'image',
          gallery: { enabled: true },
        });
        $('.popup-youtube').magnificPopup({ type: 'iframe' });
      }
    };

    runTemplateInits();
    const t = setTimeout(runTemplateInits, 300);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="body_bg">
      <Header />
      <Banner />
      <ClientLogo />
      <AboutUs />
      <LiveStreams />
      <LatestWar />
      <GalleryPart />
      <UpcomingWar />
      <PricingPart />
      <Footer />
    </div>
  );
}
