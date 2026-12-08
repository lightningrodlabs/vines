import {html} from "lit";
import {palette} from "./theme";

export const doodle_weave = html`
  <css-doodle>
      @grid: 1 / 100%;
      @content: @svg(
        viewBox: 0 0 1 1;
        preserveAspectRatio: xMidYMid slice;
        rect {
          width, height: 100%;
          fill: defs pattern {
            viewBox: 0 0 14 14;
            patternTransform: rotate(45);
            width, height: 12%;
            path {
              fill: none;
              stroke-linecap: square;
              stroke: ${palette.surface2};
              stroke-width: 0.6;
              draw: 0.1s;
              d: M 4 5
              @p(@p(h -1 v -2 h 3 v 4 h -5 v -6 h 6)
              @flipv.reverse.p)
              M 4 9 @flipv.p
            }
          }
        }
      )
  </css-doodle>
`;


export const doodle_threads = html`
  <css-doodle>
      @grid: 1 / 100%;
      @content: @svg(
      viewBox: 0 0 16 16 p 1;
      stroke: ${palette.accentAlt};
      stroke-width: .1;
      stroke-linecap: round;
      line*16x16 {
      draw: @r(2s);
      x1, y1, x2, y2: @p(
      @nx(-1) @ny(-1) @nx @ny,
      @nx @ny(-1) @nx(-1) @ny,
      @nx @ny(-1) @nx @ny
      );
      }
      );
  </css-doodle>
`;


export const doodle_comment_manual = html`
    <css-doodle grid="32x1">
        :doodle {
          gap: 1px;
          @size: 100% 100%;
        }
        background: ${palette.accentAlt};
        width: @rand(5%, 100%); /* from 5% to 100% by random */
    </css-doodle>
`;

export const doodle_leafs = html`
    <css-doodle>
    @grid: 1 / 100%;
    background-color: ${palette.ink};
    background-image: @doodle(
    :doodle {
    @grid: 1 / 10000px;
    transform: scale(1.5) rotate(45deg);
    }
    background-size: 50px 50px;
    background-image: @doodle(
    :doodle {
    @grid: 8x1 / 90%;
    border-radius: 0% 60%;
    }
    position: absolute;
    border: 1px solid ${palette.border};
    @nth(1) { border-radius: 0% 60%; }
    @size: calc(100% - 100% / @I * (@i - 1));
    background: linear-gradient(
    45deg, @stripe(transparent, ${palette.border} 1px, transparent)
    );
    );
    );
    </css-doodle>
`;


