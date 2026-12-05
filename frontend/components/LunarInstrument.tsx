export default function LunarInstrument() {
  return (
    <div className="lunar-instrument" aria-hidden="true">
      <div className="lunar-case">
        <div className="lunar-pivot" />
        <div className="lunar-bezel">
          <div className="lunar-dial">
            <div className="lunar-throat">
              <div className="lunar-aperture">
                <div className="compass-face">
                  <span className="compass-north">N</span>
                  <div className="compass-needle" />
                  <div className="compass-pin" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
