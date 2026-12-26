<script setup>
defineProps({ city: String, code: String })
</script>

<template>
  <div class="ticket" :aria-label="`Form Fest, ${city}, general admission`">
    <svg viewBox="0 0 440 138" aria-hidden="true">
      <defs>
        <linearGradient id="paper" x2="1" y2=".4">
          <stop stop-color="#28208d" />
          <stop offset=".76" stop-color="#5946ff" />
          <stop offset="1" stop-color="#4537e8" />
        </linearGradient>
        <linearGradient id="petal" x1="0" y1="0" x2="1" y2="1">
          <stop stop-color="#f3ffad" />
          <stop offset=".65" stop-color="#c2fc51" />
          <stop offset="1" stop-color="#79da88" />
        </linearGradient>
        <pattern id="grid" width="23" height="23" patternUnits="userSpaceOnUse">
          <path d="M0 23V0H23" stroke="white" fill="none" opacity=".15" />
        </pattern>
        <clipPath id="main"><rect width="367" height="138" /></clipPath>
      </defs>
      <rect width="440" height="138" fill="url(#paper)" />
      <rect width="367" height="138" fill="url(#grid)" />
      <g clip-path="url(#main)">
        <g transform="translate(299 73) rotate(-14) skewX(-12)">
          <g
            v-for="n in 22"
            :key="n"
            :transform="'rotate(' + (n * 360) / 22 + ')'"
          >
            <path
              d="M-3 -17Q-31 -48 -12 -99L9 -93Q-10 -52 4 -17Z"
              fill="url(#petal)"
              stroke="#3926d2"
              stroke-width=".8"
            />
          </g>
        </g>
      </g>
      <g fill="white">
        <text
          x="22"
          y="30"
          font-size="10.5"
          font-weight="700"
          letter-spacing="2"
        >
          {{ city.toUpperCase() }} / {{ code }}
        </text>
        <text
          x="20"
          y="81"
          font-size="39"
          font-weight="850"
          letter-spacing="-2.7"
        >
          Form Fest
        </text>
        <text x="22" y="115" font-size="13" font-weight="550">
          General admission
        </text>
      </g>
      <path
        d="M367 4V134"
        stroke="white"
        stroke-dasharray="4 4"
        opacity=".72"
      />
      <circle
        v-for="y in [0, 138]"
        :key="y"
        cx="367"
        :cy="y"
        r="8"
        fill="white"
      />
      <g transform="translate(386,17)" stroke="white" opacity=".93">
        <path
          v-for="i in 40"
          :key="i"
          :d="'M0 ' + i * 2.55 + 'h35'"
          :stroke-width="[1, 2.1, 0.55, 1.7, 1, 0.55, 2.5, 0.55, 1.3][i % 9]"
        />
      </g>
    </svg>
  </div>
</template>
