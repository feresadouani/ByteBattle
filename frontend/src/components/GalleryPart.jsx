import g1 from '../assets/img/gallery/gallery_item_1.png';
import g2 from '../assets/img/gallery/gallery_item_2.png';
import g3 from '../assets/img/gallery/gallery_item_3.png';
import g4 from '../assets/img/gallery/gallery_item_4.png';
import g5 from '../assets/img/gallery/gallery_item_5.png';
import g6 from '../assets/img/gallery/gallery_item_6.png';
import g7 from '../assets/img/gallery/gallery_item_7.png';

const galleryItems = [
  { src: g1, cls: 'grid-item--height-1' },
  { src: g2 },
  { src: g3 },
  { src: g5, cls: 'grid-item--height-2' },
  { src: g7, cls: 'grid-item--height-2' },
  { src: g6, cls: 'grid-item--width-1' },
  { src: g4, cls: 'sm_weight grid-item--height-1' },
];

export default function GalleryPart() {
  return (
    <section className="gallery_part section_padding">
      <div className="container">
        <div className="row justify-content-center">
          <div className="col-xl-5">
            <div className="section_tittle text-center">
              <h2>All Fighter</h2>
            </div>
          </div>
        </div>
        <div className="row">
          <div className="col-xl-12">
            <div className="gallery_part_item">
              <div className="grid">
                <div className="grid-sizer" />
                {galleryItems.map((item, i) => (
                  <a
                    key={i}
                    href={item.src}
                    className={`grid-item bg_img img-gal ${item.cls || ''}`}
                    style={{ backgroundImage: `url('${item.src}')` }}
                  >
                    <div className="single_gallery_item">
                      <div className="single_gallery_item_iner">
                        <div className="gallery_item_text">
                          <i className="fas fa-search-plus" />
                        </div>
                      </div>
                    </div>
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
