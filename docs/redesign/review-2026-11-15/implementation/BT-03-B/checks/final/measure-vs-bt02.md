# Measurement: build 4 of BT-03 against BT-02

Initial transfer, full-scroll transfer, CLS, LCP, max event and total main-thread busy time, with the change against BT-02 in brackets. No threshold applies (plan §4 note 2). Headless GPU (checks passed): liveness before and after in this folder.

| profile | route | cache | initial B | full-scroll B | CLS | LCP ms | max event ms | main-thread busy ms |
|---|---|---|---|---|---|---|---|---|
| desktop | / | cold | 380,850 (-3,626) | 1,123,197 (-3,626) | 0 (+0) | 52 (+0) | 56 (+24) | 2,009 (-88) |
| desktop | / | warm | 56,826 (+95) | 604,255 (+95) | 0 (+0) | 64 (-4) | 32 (-16) | 2,019 (+93) |
| desktop | /games/mobile-legends | cold | 1,654,161 (+4,087) | 1,856,100 (+4,087) | 0 (+0) | 68 (+0) | 0 (+0) | 400 (-62) |
| desktop | /games/mobile-legends | warm | 83,949 (+207) | 90,970 (+207) | 0 (+0) | 68 (-28) | 0 (+0) | 382 (-81) |
| desktop | /games/mobile-legends/boosting | cold | 724,363 (+4,087) | 727,788 (+4,087) | 0 (+0) | 52 (-24) | 0 (+0) | 285 (-105) |
| desktop | /games/mobile-legends/boosting | warm | 88,805 (+207) | 92,230 (+207) | 0 (+0) | 64 (+0) | 0 (+0) | 281 (-41) |
| desktop | /games/mobile-legends/boosting/custom | cold | 760,685 (+2,501) | 761,247 (-208,267) | 0.0150 (+0.0000) | 68 (+0) | 48 (-24) | 1,018 (-622) |
| desktop | /games/mobile-legends/boosting/custom | warm | 125,343 (-1,379) | 125,905 (-2,879) | 0.0150 (+0.0000) | 72 (-16) | 40 (-16) | 991 (-737) |
| desktop | /terms | cold | 409,979 (-312) | 410,541 (-312) | 0 (+0) | 40 (+0) | 0 (+0) | 286 (-94) |
| desktop | /terms | warm | 146,133 (+0) | 146,695 (+0) | 0 (+0) | 56 (+8) | 0 (+0) | 280 (-94) |
| retina | / | cold | 400,996 (-3,626) | 1,384,818 (-3,626) | 0 (+0) | 48 (-12) | 112 (+24) | 2,417 (+70) |
| retina | / | warm | 56,826 (+95) | 845,730 (+95) | 0 (+0) | 68 (-4) | 112 (+40) | 2,398 (+44) |
| retina | /games/mobile-legends | cold | 1,666,037 (+4,087) | 1,867,976 (+4,087) | 0 (+0) | 64 (-16) | 0 (+0) | 402 (-145) |
| retina | /games/mobile-legends | warm | 83,949 (+207) | 90,970 (+207) | 0 (+0) | 72 (-16) | 0 (+0) | 376 (-188) |
| retina | /games/mobile-legends/boosting | cold | 724,363 (+4,087) | 727,788 (+4,087) | 0 (+0) | 52 (-20) | 0 (+0) | 296 (-168) |
| retina | /games/mobile-legends/boosting | warm | 88,805 (+207) | 92,230 (+207) | 0 (+0) | 72 (+0) | 0 (+0) | 302 (-27) |
| retina | /games/mobile-legends/boosting/custom | cold | 760,685 (+2,501) | 761,247 (-208,267) | 0.0150 (+0.0000) | 68 (-20) | 40 (-64) | 978 (-694) |
| retina | /games/mobile-legends/boosting/custom | warm | 125,343 (-1,379) | 125,905 (-2,879) | 0.0150 (+0.0000) | 72 (-16) | 40 (-24) | 978 (-592) |
| retina | /terms | cold | 409,979 (-312) | 410,541 (-312) | 0 (+0) | 40 (-12) | 0 (+0) | 295 (-131) |
| retina | /terms | warm | 146,133 (+0) | 146,695 (+0) | 0 (+0) | 52 (-24) | 0 (+0) | 280 (-149) |
| tablet1024 | / | cold | 368,960 (-3,626) | 1,111,307 (-3,626) | 0 (+0) | 52 (-24) | 40 (+0) | 2,011 (+26) |
| tablet1024 | / | warm | 56,826 (+95) | 604,255 (-121,845) | 0 (+0) | 52 (-12) | 32 (-16) | 1,917 (+627) |
| tablet1024 | /games/mobile-legends | cold | 887,495 (+4,087) | 1,089,434 (+4,087) | 0 (+0) | 68 (-8) | 0 (+0) | 399 (-76) |
| tablet1024 | /games/mobile-legends | warm | 83,949 (+207) | 90,970 (+207) | 0 (+0) | 72 (-20) | 0 (+0) | 362 (-77) |
| tablet1024 | /games/mobile-legends/boosting | cold | 724,363 (+4,087) | 727,788 (+4,087) | 0 (+0) | 52 (-20) | 0 (+0) | 287 (-97) |
| tablet1024 | /games/mobile-legends/boosting | warm | 88,805 (+207) | 92,230 (+207) | 0 (+0) | 68 (+12) | 0 (+0) | 306 (-27) |
| tablet1024 | /games/mobile-legends/boosting/custom | cold | 760,685 (+2,501) | 761,247 (-208,267) | 0.0180 (+0.0000) | 60 (-8) | 40 (-32) | 996 (-719) |
| tablet1024 | /games/mobile-legends/boosting/custom | warm | 125,343 (-1,379) | 125,905 (-2,879) | 0.0180 (+0.0000) | 72 (+0) | 40 (-16) | 1,057 (-936) |
| tablet1024 | /terms | cold | 409,979 (-312) | 410,541 (-312) | 0 (+0) | 40 (-8) | 0 (+0) | 278 (-145) |
| tablet1024 | /terms | warm | 146,133 (+0) | 146,695 (+0) | 0 (+0) | 52 (-4) | 0 (+0) | 287 (-201) |
| phone | / | cold | 407,279 (-3,626) | 708,968 (-3,626) | 0 (+0) | 7,520 (+80) | 48 (+0) | 829 (-444) |
| phone | / | warm | 63,109 (+95) | 211,958 (+95) | 0 (+0) | 1,252 (+0) | 40 (-8) | 818 (-126) |
| phone | /games/mobile-legends | cold | 1,664,622 (+4,087) | 1,665,296 (+4,087) | 0 (+0) | 13,876 (+308) | 0 (+0) | 435 (-96) |
| phone | /games/mobile-legends | warm | 88,048 (+207) | 90,070 (+207) | 0 (+0) | 1,276 (-8) | 0 (+0) | 390 (-83) |
| phone | /games/mobile-legends/boosting | cold | 727,788 (+4,087) | 727,788 (+4,087) | 0 (+0) | 5,612 (+296) | 0 (+0) | 417 (-116) |
| phone | /games/mobile-legends/boosting | warm | 92,230 (-306,042) | 92,230 (-306,042) | 0 (+0) | 724 (-940) | 0 (+0) | 400 (-129) |
| phone | /games/mobile-legends/boosting/custom | cold | 761,247 (+2,501) | 766,867 (-202,647) | 0.0190 (+0.0000) | 5,552 (+60) | 0 (-88) | 1,809 (-524) |
| phone | /games/mobile-legends/boosting/custom | warm | 125,343 (-1,379) | 131,525 (+2,741) | 0.0190 (+0.0000) | 732 (-8) | 0 (-96) | 1,861 (-298) |
| phone | /terms | cold | 410,541 (-312) | 410,541 (-312) | 0 (+0) | 2,892 (+4) | 0 (+0) | 274 (-131) |
| phone | /terms | warm | 146,133 (+0) | 146,695 (+0) | 0 (+0) | 676 (-4) | 0 (+0) | 323 (-104) |
