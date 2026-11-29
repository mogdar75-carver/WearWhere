import type {
  CalendarOutfitEntry,
  CanvasGarment,
  DailyTravelPlan,
  DrawerGarment,
  Garment,
  HomeZone,
  OutfitSuggestion,
  PackingChecklistItem,
  ScannerBatchItem,
  TripPlan,
  VtonPhoto,
} from '../types/wardrobe';

export const IMAGES = {
  // Screen 1: Onboarding
  onboardingTrench:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuBj2H0qvJTghqAfairHhh6NayAt-kFX1ze5S7X1jvARiWzvc9XVvhkG5GyvDj75R71Upq_wVsl-1cy4UUwBFXTzCQ1X2OgUEkG9JrwSlahV2VSNQwtn7GNjmjaPVXgxUp0DOPgvlskttg3SPQuB3yN85RDRxXKJMT8cs7Mh9Bfi6Zj0-zEmWFtmNYTNIyhWZNfLhlaXVrHp_SBGScn0e86ERDobm05QBiwKNIoO0C1e',
  onboardingSneakers:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuAnPb_RWgC73Os_bHrTCX8c3iL-bYgNcKu6SrjtlnGUeWPwi_gzBxHWGtLHX3y7A8vUOkEXzVHNPno2O1XWo2dGlvKPJyg13Itbh5mGaZJOBkJleilfupZyi4n1VWMy4gH54LMKHQ_TksM14IESB9w0TpIBiRLo3-cEENxaOBfKNLQ7cKsnf2N9XvbDckeQZr_Dfed5cGt6mOAMvBM_hf5o64pn_LuePVwZtCqo9kdt',

  // Screen 2: Home Dashboard
  homeOutfitWork:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuC4bpfN5pSoKWxBpyUUTf1idf66B6WodgaCrINZLPBANDV9a10EooAhfJXfMw9PlGXpzJVmagTnRccJfGLGjfDmHFPDI_Ku2MM8FafXMGrCL8-OkkxafmYNjNzudoHhbUhv_o0hfdnXEzQ6pbrXEJEQvl6ldtNUcAfqXxDHl_sVwmlFcjsmF5gZydpL7FGSpPyc2Y64sNo83BqCbFGtbn7S8MkuqHPwl-prxdvs1RNe',
  homeOutfitCasual:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuCZ31nwbqGEr6EB8Rjxgr9yGvMp3k2eOvfz643lcl6zppHI8HDtkHo2sEj-WTAnKWd-1qK9kjfBTS62ZA6sOpgOQywF5G1b_MjiWbFa1Za5Q2JUtM191_nSSmCUVCV9aj5kSR6SVW0tco_ozNgy3fVa4V7eTEB-bCvUUvbKg6KnmdWgoZRhmfcFoYMQokPcqDKLnB5qdCDKUVzG9uYSf-gmBL6kb8wUIOcCuv2EuguR',
  homeOutfitEvening:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuBhFt5gEKWa1YZ2B5MART08eFrZ1XtZPccIUUiarxWT_W6xb2J4nYC6PSs613_osmOV00iGEHeXNHbTgCy1003CYGd9ac3IUjK8vlcm77hhRfYMeWfHBqp9EppyxQkNfItFMb8Amf6HuEsiyGdQI0jT3zlQ65TGR4RpcCImJAk_OvcWDx3O0eqmN2OPSlniSMxbVr0ZrioMJg0eg-hXVUpoLy_3TrlDp8kswvbqxXh2',

  // Screen 3: Wardrobe
  wardrobeDenimJacket:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuAS4DsKy0pfXJf23YmhjRS7w3q2rhT7zBm_UQHox251KQ3hycbJkfWsizOrltuza4NeJsNBS-h8Nt0uQVh4wYAYE_-Iu3tUDSlzeFqv_8iX32F7sHteZGb_d8X_lqfy8W-Ft4-nIxo9X0lvmBgrU6SsKT4bXKj2VYs-jfXlyhlnYTSFusPFF6_iJSems8aeZSO22lZENbUFAyTdIpJBOC5q4G_kxSrf0mGw-u4TY8c1',
  wardrobeWhiteSneakers:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuDB6Z_PMRzo_4kKW5MD8ZJRWwYfsjXRP05Dcu_-xbyyerI1aOs-iXn6FZsHmaJ5-ezrYuY691H6Ma321SQq39AUfyx7qGS6H8i9YuxY9QMcrhamqSOiPvUdukWvrFVS3ItjF4EBBsYAN9mJxJonS6bffXQ159eZOCU8n1ymMdIJIKZsovOjsznF0dU0kCeaozhvz_-gkna1wMLoW_rxnasQQHSg06wUS5yPk48kqAzG',
  wardrobeBlackSilkShirt:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuCklmD6srlCWyLFPTm6ZauHL0qpPHe6XW_CdNZ6doo5Ufo4QQQCd1iwvfl8FsKGdruIJmMN_HmFevuyvIilORErXOAAw0_B5dvGPqY6E5JFKrK1ZE_BEbXbXJ5APW4k8FJP_cwb_rJzx9EgXyYKQeeo6Tk_gVHU0Zag0jtL9RqGLJWbb24YqwOtG51ernLCn8eFRjxKe-fdae1bx1rtEkK99w6ryOiNUTrbmiwhhLZH',
  wardrobeBeigeTrousers:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuArrQyur8eROVwPrMLrQAoGmLMpDoC9RHTXkjtalDyyCk3FTY3CuAm48NdqplFrZZlFvn6zgqWBGgX6ibncURwmqIH1FYctyIVteepusUTWPG-NIs5iE7Gg-ZgcB7RS8LsBwUyzdo-ioLSeMUC1qus5QmP3IYC8FBlsWxHc2uKB8XIekVTj6MfJR_jBdHdgl4ZSWeAjkyXqRcqPyozUG00D-KRW8VAV3twXgKIdiFFf',

  // Screen 4: Scanner
  scannerViewfinder:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuAApWetd5uVrvk_azVi17rKdAiIo46S3-0rNU52VNTBSljPa5HLK2MZ-lRMf11WmiOOAXbd7rQkhvuUo1jSuUPsJIxcjXYCvsKqj__1ESEq9NwDhA784m58mZl81CEK83zqlSwu_cVngChK-bmjvHyQbE2YD_B9aOfzfoEKHbvZX9ZTm-HzFdsfhJN5yZf8omIVj7Qn-Vd6l_7Aokff5jV7Lmtnf1OfnMIkFYqjN8KT',
  scannerSweaterCutout:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuDe9hmFnhlVgJ6iujt7omMeQEYS2nKp8whxo47aX54jMOx2lLfF51t8BkuypLjCdCBxbUzFhBQKvy7TnZkj7mJSwtRzQP1wc_k2hyex5zA72FPKvPdWB-F2ynm8VBinyvjb6izLQ6lIwb4_VNEeT61T8Wn0MuvCH8iDQUoSzx67RV9cYD5zUlbZIFoVQo0buMaLtypOaGOHW_pprKF2SfG3dqS1SbTRl0ZczA5XWwEE',
  scannerBootsCutout:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuCmyBNoN76hqSj0DT38Wj22DrIf5G9dEGbkn35NKdGhOT3xMEMc1NKBcQOhT9uP7VmyuHDquFqu7uuFJPfvJn4yv7KWXtOSbPGM1Qi-HtQF3PJWJza6aw_h10YxoQhdpRhUhYdg3b_O6GlObmzYCg_b3x5aQmkZBLszqCQDBNdRrvvSJa_eXQs6LRCH082MJyukAgDf1zn48YFQaPpyWrHVA0i2LYEz3OQ2rfKLZ8T9',
  scannerScarfCutout:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuBiVAADGu-wKXpIhsbweWLPxHX4FEj0qXzGpOZ6qtHc8Hh1MM1O45OXV1Qm2QSyHSqRFOZ4R58C0tnkyHjbOIYF3KSLBnSrowOw4YbHqOOkiP_3IJOH33718ClILxN_MlprqcqZeSFZTMTnS7P53XUbolcx0KpziDwcNQxjPSYa5_zLUcGuLLJNGjssFU7H96NuNjoe2ojw_TagLBYMl0-uJGV6xHxak8Shbl-Ivpgl',

  // Screen 5: Studio Canvas
  studioWhiteTurtleneck:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuBfq2DqBsRNmXeL_ylQ1T7fecce8gp1L9GSfUs7K-CKP3q-CLRiVhu_y4FFx4yoQvLWZ8InUutiGswfWX0STfMoR5frbm6klxDVM3MZMrpd8JaXWTj9-Uw1W77XX1qXCNPoRi3NVyzwQBakQu8GuluhiQkkgtUIfyW_G7f9zoWmkcdzWdcBP7YrNrrZnd-gfpEsNC9HVUSErIY_RZffcOr-c2M4hAE5wX-QiBH9dNLf',
  studioBeigeTrench:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuAly6M5KqAxJYOK7eDeLdAdzN6_8Qo4xmjZ7hqOgJ3kJnZduzd8ZomJII0bWCgoBYm_64wC_MmHxtZW0p7VhYlSwQTBI8ng17jhMo9is5zFfM_Ntg_XCnNL4wXdNjmJPCen_UBOSZOM9IVEwjAmTnxwi2YKcM592gytAM3OdX5bcAR4JgGrf6uMm3yASL6XqzjPt2mp_Lb6p2aU2ixOaa1lQ-Y6q28JqXq1oudJ4UzK',
  studioDarkDenim:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuB0XjQvztK21EF6Ky8mPTbUQO2SrtjIrNnMSWE1t6kqSNiChM1MedfI2KATJ5ePyVT5g2v69kQbqd0-ADXHk2DBFHpxD2kx1h7LOUTvH0qWrCunH7wg7tAYeh5f8nOOhD99KIMf3cSL3tsrCMAuwLlfC6ut9_AhO-JmzeeUk7HTM7naTaAUwQpZF23EYfYrVX070bR9LCHU7U9vSY4NaJA51fna9t-gUEtOwJh3Y7Cv',
  studioBrownLoafers:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuBAteigtwaYRI1n5M58RUKfn9yybIiKGvJwJixUPM0X176t_nz5pImWjFueeAF_IDA8BxCW9gKQNbPayvk_skEIt9-j6FxPcrb_1FvTE1tXyLqCF4TdlGyNVGpBVhTgNz8G7FJmmUZ5uKTWvVGMnOIsRZuFbUgAlW4APnBbudM68aGWzM07c2imsph39yLAWmsQWwupo5dQLjbpNvAGeL_1F8UUuSy8mLdF33CbZzke',
  drawerPoplinShirt:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuBAN6-mVJ1ic41pky_o2naknN05qoaSxn_aApv0nW9Q9vlaXxiMW-JCUxq0WV-mb9lVQY5BoOGIkErUIV6SH0EFq5EFF_GBA92bobZ_uD9xTKKxM1oqj66TEd1uG9_YgkdTPQh4PCtUxpNCzwHfgrAOSSeVBh_kF3gIW1DAjyU0eTeGvEQN9Wec7OjjZsHDnCOfkv_vxd-RQIWyph9nzPztMcj8K-aizEYECtpl7hn8',
  drawerCashmereSweater:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuBj5zKzG7iCzcTkzk_maaII0YU1g46OxKu7Mh5IfXLM6UfMbKWqWQLuSsjLUJdBEjHp9QpBG8yVFhoPVvGRLJ-AB_O2J8fh-Wh0lTIuZdBVtQv1SmFiNz9NTrf_ErCW3hginEqn0wnZ7BOBUqi15YX89zORpxyu9y12H5NFthriS65IixhtGnjoIyZjDZIu-k4ZIv8Wa6eA1smEdt6iHlE5ymS_foOm_aUBIl5vBas7',
  drawerGreySilkTop:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuCwiabZbCU1x8UjPKeC9DTcGiskNsT0U7N7fsdn3dJ-SohiQJKRkG1K8Jr9ZcL1r42aU5MFddEaERfXAJpsGDGiPCaCKwU6_YV9g1gvWcJqxwulLvTkL_O-44u-o5gcNMO_EVVv2tk9H4zG2W45-nL_VTygaJRQ-f2XtU8XCHsNiOug15PRNP4X9Cn-_q2qiJoJVFtRmKj17mk_VZA9Qqy-l2cZZJXkQri4evNERQd-',
  drawerStripedTee:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuBZWhVBFqgSHuVoiht6fAnaUW-28WZvB4TnMdRAwEIG2bVT3WmaDwRUa0-WhCSP3X235UzjFjY7ugsBKS05l5gmTSSEh_rM6ce5gXgj83h_BVsDNfiQwAJf0uePJCxNvOvqm_4TR88KqejGmxSrd3LmMPa0YWT6QtSbbpAcEEhphR0VWSNlbEU5UED8tXg8hAAY25RZpTqUNhQO6bnn_psCBYk7EEYblDxcE0gpLOv_',

  // Screen 6: Virtual Try-On
  tryOnAfter:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuDEYzU1NgahCy4tdYUeWwLcTjjx7BONqnpTAH4RNEVaJr4OsvIYcz8f7CLo12rd3tkDgOMTxeOhfNotDQzUH06vTFXfCTptTV2cauBMJEWJJa16QYsORKuS0d3Y2mmT9EE92c9hxv6pVVMmY9EhEo4jKphDUe8bWBjCDgbFAyol9bIxOeGHTyhMq4ORLEIE7H8xdJDmKvtq5BzaQPKFTtiG5A5sbQbBUYLDmw2n4IYW',
  tryOnBefore:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuAqcxuQEy_lGYtCx6JMfyXNoZu8lWRwqCMO0zn26Ju9gfVt0QD96ESCKiDCcu2H_NzrQSqZ1rEs-aWAaQ3hwQjfyG2lnlebO5I-Y_W3p3KNQKtng7nhm5ogfK8Web7VBSX9T_6Fx6fka4H4fa74yECv82woj4fjuVPsgbNFL9q9VkaVhF__0lBmzVki6_op-H2y1-tXx-8rjgP9rQlfIu1TlTCiG0tf-do1RSM1nr-g',
  tryOnSlipDress:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuAl_Cq1XLZ82GPiI0E8uRItzhsuW7IvFpdJ-K80ogNJ8UGv2mRzpVow2_eo_AJVEwnwjKjz8gbOQLWkZYbwH1bVM7waFfI5IcLLkI716DLCIR2uAA2V7ZM-UtBYOiOn9hKKdGRessDD08Mw0Q0YiRI8CgOKIty8l65oT3iy1o8Kod1ln0iDJ9T_5Uj2rpTk9aQF84IVlzRqMzcb-EzzvGIlUnRmJSelGxRyM_UZJV3r',
  tryOnBeigeTrench:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuBa2WcrCLbz3y-nQJxqVFVCbYqsTzF-NbUdPSNOmRVknslG5Bag6FpSHSGNFGTk4kMAi72yBMkOYkgI1GjrVVSwSnWScK7ViC5lv3ZqAk4WbomnAwbxZpKa9RE6MGUrLp5637RbJYLzewKHz02cy8vw4Pab0YYdGPve5T_3XBvcF1-LH_GJ6JEz9fbS4PtUMaKDfSeNfDN5zFF74i05BQkwTtzGgmLHlpIc_2gHh8Bv',

  // Screen 7: Smart Suitcase
  parisDay1:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuCYvpjFuAJQQT9mG3hzZt75S7UxC5PFK8PtjDgD5V8xeZF7o2kQ-UI63IelclUHj63l0LDE8HejPXE10772WhTW-LVF-OuB22hsjm3Nkh_ajGG8kvIQfNwt7PAX9wyYVhjOtCteZZID5Qf8B2wPopffVojC7fsqPMg_u2BcfVqnS4AW_NbxTziwXXFBykrf_fwoc2_FaMvSOXvR5PV6y4vbJowccn_Um0AD6iDSuxDv',
  parisDay2:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuC4mKZVVDq7ajOAMPNy0nRXXjH9TQ3cXjs9VE69UJotZCUfcp35z35Xj9asD8DHFmJsDDO01Di61Mlz-tDzexILbPys3eoxtb5PgWPBAF3EgZ_vVh3y1c-NulAFxPkgTLUW6vzocqYaf2tCD63go4Y6w4W28tQwhOeuo8jboeMokZuOmHB8W8HWa6EOi1zdanehKcpaHppsgGm9jiFD9lYSxcF647OyEqgwWi55holD',
  parisDay3:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuBt2LMiwFrcj5kdB0bVE7iioXTvXOv2z6qKnbI2ZhnmBCsEwHg28BxneCKjPHFoX_2B2zMGtv-CMJjemR1uPS80OgSW05DxV33auf2vViXMPYgUKRHv-dv5dqP8X7YqG2BsfVtpE_uRL_JEBJR90hVFeDM8OaoUNkswrnHrlkDKRlPLe0bnTmQ5RRnWJFwP9yiT0X6Kf53L3ujZPb0aaYWN0LCD1QnfgIXQw_SpeRzA',
  parisDay4:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuAQdqO256HMQTF9_12r-lJL63EMQkR8RywKzO6UwyyU9iRwYS-YRgxUXuNglAmOTFYS6F3mRZzpu6cOkVK4EQx3BC0RjKBD0Kn-mKGH4qKcC22j85g2AS9-z3EULvGf9dhBsGjdcZOU9F7LYYSuBs0jlzRNVT7S_ITmIiVx4czoEFMcMg1fQ2PP6gnKEI188gu8vwt2lbEUgBSCpHbZNXR0p4qDToeYl8ocNRx8vYGu',

  // Screen 8: Analytics
  analyticsEmeraldSkirt:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuACYOy915RAxqJB_fIxN6DQK7EqrACEDo4vx69fQg_Zr6B6KBSh5fbdwWuhSNcOWfEJTmyXGbFR4Z4g__KT5q0uZV2Tjp6MJuL6TLUFw-8doY0LaV6SU-o2ZFrpvaImjzg5NzCOEiAitEQLa1pD6kBRH2I4uIyC06XFh0ziqG2I-huIhG_aJ8YdEsibIOX45H0GRZHtidZBVIZ2xRdscwNChHFD27_RLu2NhB_PR8Ct',
  analyticsWhiteTee:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuBWTsDkZIkOdsIOmOcGQpCVWfb_Cx-TJY5FCzOX1zqRo-T1mKOrucsYoavG-L_I7uCrhFtW_lwuizQs1CSdSBD1Y8deTiz9OzAOuEJxXef4PYXcaEaazqsmjDsTiqCRlQugjHR9sVWi1zucX5zeBuGljm_g8Wza-5oo2Uvy-yxaquZykcVP5_ayTmOAUYJbbxL3FffTSnlyJowk_Eb-qFoYaMGP7InppXOnZBbz59Ib',
  analyticsSkirtMini:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuDlpyANYhDyW44lyOdGE1SYV1qyCMWotl0Iz233SCwADd5S8aN4DqqZ6EytcDj-ipLY0D0P24IyaHj2nhP2M5R8-X4yt-0xv9MMN4XxMsxUO4bnUsHZh9Yr3UnX6JIpzNrxl1UeLsSeN_h_bWcfbd_YvNXYazNDNVGQAguHyfQmJlhq9KG-dSoOzgm7JhH-a9BbJCGkI6ti19u3ppzeu227aIxBSbyHVDb9MJMsaGcL',
  analyticsBlackBoots:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuD3MbzFeZAiW8ZS_o_iGeHY181fd-06iGW-D6l72iuDfaKDyirmd8cu-yWQy12wwzvx_NTXduSdqeSdtoMoyiaNp6bEaIlnV7X18ZsOZQzmFWuUEnSOcmFuXyB0_8ipR4Wl0dVUvOFA9OML1c5tpBFfxmOEIas4qplAOh0ptgi5fqXlazXN49p9it-H2FLHYqrtidR_ye2tt-CIjcoFqo4Z6T-ZwKPyyqlB2DvrHRQN',
  analyticsCreamBlazer:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuCpBCHl6AGlYH7io9BHziYPq0CMOnQq0GUztrhrTh5KGclAxqpra_7OU5uxGfNkiZfw-fZh2Hh6wTOYKj2M5kcGINvj8RrHGzbXxYxvBV22DYwPUezKXdKbiIUBTpkGVfNgt5QiyEhx2Uw-E4uc7dfjDjf862j2VB84Wi5eGotEddsUZYpIw4Clt6OpgNRaUNkmR-znvVT-SXxR0I0ZPGYzr338YuuL9uZ7SBXwuyRc',
  analyticsSkirtMini2:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuBdqKNf6opSTUTZu2OE1Q9VDCqRmejq8xR-4VIESI7cZrg-EiShNKp9iAbRuK7F0em2YclZowXS3JX4Nj-ozkctpPUKAdyRVyg0J9qk96CG0R0o-VxTaO45qvZoK0q43ZMpGuJDlmIVUnM9rEUqD_vUcoF1rv9uYQ1hX3u3kEKJypWJOxcJoJAG5xmCDGpSZXqdzlgEdG69VYMThlJ9uqpMIHrcJfLRVAI9jRA-DuIY',
  analyticsBlackBoots2:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuBvA3fJ5OpmLG2vcXKACd0C6IJrZHDZY8ELpPBl-NGZK8PZQAIvZCEM89BkW-HIM1g4Q0gWAzqJVvZcHUUcyIbJfL2I4k7SXY2HQwWWDXmcWa9vZIywDTUGsimOivHPrnbQu4HBA5x1BrXib59ch0cqPJWG50pk4xOFw3qBQRxNXZf9KNYUMoMk-9TeV-3aDDMgfc0cxacgwMgNBpipM3qdw35uKV6HgruaICpc9CD3',

  // Screen 9: Profile
  profileAvatar:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuBUJxzZMTg_vQADynDd6aU2l4IV7OYYM0Y-fCKFvQp7lTtHNbFeUrpzn7-6SzsTDAbhkTCQa8aWZTSc-MNSesK9ppLQ-JkJb0pNMs4fe4u6kQdqumjgqCNhNdNNzWmW-QldCLbYembfAlzaROU1KUxccT3ZVLsNCFeDMpbhwFi4SSb2XWoZl5XkLiBxV-KXQMsJM_y0M0G-t0pHpjIHq8KbbnlVIJ9FxY0AKbxpe8fT',
  profileVton1:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuCyMyiUhpIKfR-et5QOVAxoATu6QmTZk--euLw7JUB1b8824HMvR4R4_5TGAqZ-p_jtFn0JBKk20YDaQxTCrCurNQUNjIRiNYdqElMMpcZWh-JRJlpk4t2gTnlUaXj6ISdRtS7olXI5k52cr7RV25XPlN9IQkj6A1d6eYY0bsMSX620r59djalHR0zFfplSxkcF30hPnVKb4KL4Q8E_5syS751_2g_Rs36KVCuDVkSJ',
  profileVton2:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuB8ctTSyJU_tUjOKeTS--y4g1k8RTMKjXZeAI7umesCg0G9j75Nq2hv0SurqbwJRGDmai8yQPunCLGYiOPC5DBH6NOpHgH4rMSPY4GoTFGGEMkZqCy0Th2QdHvIrieBVAS4FL1nyTzp02toEqvFYXrEgx_4gXScn3ud9fCKfEKmkIgbATCGqE7ET-NUsl6dt247TWAWF3GNorhjVXARm27QapquCWJTPQC5cDLS1etx',
};

export const INITIAL_GARMENTS: Garment[] = [
  {
    id: 'g-denim-jacket',
    name: 'Chaqueta Denim Azul',
    brand: "Levi's",
    fabric: 'Algodón 100%',
    category: 'Abrigos',
    location: 'Armario Principal',
    subLocation: 'Barra A',
    color: 'Azul',
    season: 'Primavera/Verano',
    price: 96,
    uses: 30,
    image: IMAGES.wardrobeDenimJacket,
    alt: 'Chaqueta Denim Azul',
  },
  {
    id: 'g-white-sneakers',
    name: 'Zapatillas Piel Blancas',
    brand: 'Common Projects',
    fabric: 'Piel',
    category: 'Calzado',
    location: 'Armario Principal',
    subLocation: 'Zapatero',
    color: 'Beige',
    season: 'Primavera/Verano',
    price: 185,
    uses: 100,
    image: IMAGES.wardrobeWhiteSneakers,
    alt: 'Zapatillas Piel Blancas',
  },
  {
    id: 'g-black-silk-shirt',
    name: 'Camisa Seda Negra',
    brand: 'Theory',
    fabric: 'Seda Morera',
    category: 'Tops',
    location: 'Armario Principal',
    subLocation: 'Barra A',
    color: 'Negro',
    season: 'Otoño/Invierno',
    price: 180,
    uses: 40,
    image: IMAGES.wardrobeBlackSilkShirt,
    alt: 'Camisa Seda Negra',
  },
  {
    id: 'g-beige-trousers',
    name: 'Pantalón Pinzas Beige',
    brand: 'COS',
    fabric: 'Lana Fría',
    category: 'Inferiores',
    location: 'Armario Principal',
    subLocation: 'Barra B',
    color: 'Beige',
    season: 'Otoño/Invierno',
    price: 116,
    uses: 40,
    image: IMAGES.wardrobeBeigeTrousers,
    alt: 'Pantalón Pinzas Beige',
  },
  {
    id: 'g-beige-trench',
    name: 'Gabardina Beige',
    brand: 'Massimo Dutti',
    fabric: 'Algodón Gabardina',
    category: 'Abrigos',
    location: 'Caja Temporada',
    subLocation: 'Trastero',
    color: 'Beige',
    season: 'Otoño/Invierno',
    price: 190,
    uses: 24,
    image: IMAGES.tryOnBeigeTrench,
    alt: 'Gabardina Beige',
  },
  {
    id: 'g-emerald-skirt',
    name: 'Falda Plisada Esmeralda',
    brand: 'Sandro',
    fabric: 'Crepé Fluido',
    category: 'Inferiores',
    location: 'Caja Temporada',
    subLocation: 'Trastero',
    color: 'Verde',
    season: 'Primavera/Verano',
    price: 68,
    uses: 7,
    image: IMAGES.analyticsEmeraldSkirt,
    alt: 'Falda Plisada Esmeralda',
  },
  {
    id: 'g-white-tee',
    name: 'Camiseta Popelín Blanca',
    brand: 'Arket',
    fabric: 'Algodón Orgánico',
    category: 'Tops',
    location: 'Lavandería',
    subLocation: 'Cesta de Lavandería',
    color: 'Beige',
    season: 'Primavera/Verano',
    price: 35,
    uses: 28,
    image: IMAGES.drawerPoplinShirt,
    alt: 'Camiseta Popelín Blanca',
  },
  {
    id: 'g-black-slip',
    name: 'Vestido Lencero Negro',
    brand: 'Reformation',
    fabric: 'Seda Satén',
    category: 'Vestidos',
    location: 'Lavandería',
    subLocation: 'Cesta de Lavandería',
    color: 'Negro',
    season: 'Primavera/Verano',
    price: 165,
    uses: 12,
    image: IMAGES.tryOnSlipDress,
    alt: 'Vestido Lencero Negro',
  },
  {
    id: 'g-blue-blazer',
    name: 'Blazer Azul Marino',
    brand: 'Sandro',
    fabric: 'Lana Virgen',
    category: 'Abrigos',
    location: 'Tintorería',
    subLocation: 'Recoger antes del 11 Oct',
    color: 'Azul',
    season: 'Otoño/Invierno',
    price: 240,
    uses: 22,
    image: IMAGES.analyticsCreamBlazer,
    alt: 'Blazer Azul Marino',
  },
];

// Zero phantom offsets: counts strictly match real visible garments in the user's wardrobe
export const BASE_LOCATION_OFFSETS: Record<string, number> = {};

export const HOME_OUTFITS: OutfitSuggestion[] = [
  {
    id: 'outfit-work',
    occasion: 'trabajo',
    title: 'Sastrería Minimalista',
    subtitle: 'Blazer negro · Camisa seda · Pantalón pinzas',
    harmonyScore: 98,
    harmonyLabel: '98% Armonía Cromática · Paleta Cálida',
    pieceCount: 3,
    image: IMAGES.homeOutfitWork,
    alt: 'Sastrería Minimalista flat-lay',
    alertMessage: 'Atención: La chaqueta está en ‘Caja Temporada’ - Trastero',
  },
  {
    id: 'outfit-casual',
    occasion: 'casual',
    title: 'Capas de Entretiempo',
    subtitle: 'Gabardina camel · Punto crema · Denim',
    harmonyScore: 94,
    harmonyLabel: '94% Armonía Cromática · Neutros',
    pieceCount: 3,
    image: IMAGES.homeOutfitCasual,
    alt: 'Capas de Entretiempo flat-lay',
    alertMessage: 'Todas las prendas listas en ‘Armario Principal’',
  },
  {
    id: 'outfit-evening',
    occasion: 'noche',
    title: 'Noche Sofisticada',
    subtitle: 'Vestido satén · Abrigo lana · Mules piel',
    harmonyScore: 96,
    harmonyLabel: '96% Armonía Cromática · Monocromo',
    pieceCount: 3,
    image: IMAGES.homeOutfitEvening,
    alt: 'Noche Sofisticada flat-lay',
    alertMessage: 'Atención: El vestido lencero está en ‘Lavandería’',
  },
];

export const INITIAL_SCANNER_BATCH: ScannerBatchItem[] = [
  {
    id: 'scan-sweater',
    key: 'sweater',
    name: 'Jersey Punto Esmeralda',
    brand: 'COS',
    fabric: 'Algodón Orgánico',
    aiTag: 'IA detectó: Algodón · Verde Esmeralda · Otoño',
    categoryLabel: 'Prendas Superiores > Jerséis',
    category: 'Tops',
    colorLabel: 'Esmeralda',
    color: 'Verde',
    swatchClass: 'bg-on-tertiary-container',
    locationValue: 'barra-a',
    locationName: 'Armario Principal',
    season: 'Otoño/Invierno',
    price: '$45.00',
    image: IMAGES.scannerSweaterCutout,
    alt: 'Jersey punto verde esmeralda',
  },
  {
    id: 'scan-boots',
    key: 'boots',
    name: 'Botines Chelsea Espresso',
    brand: 'Vagabond',
    fabric: 'Cuero',
    aiTag: 'IA detectó: Cuero · Marrón Espresso · Invierno',
    categoryLabel: 'Calzado > Botines Chelsea',
    category: 'Calzado',
    colorLabel: 'Espresso',
    color: 'Negro',
    swatchClass: 'bg-primary-container',
    locationValue: 'zapatero',
    locationName: 'Armario Principal',
    season: 'Otoño/Invierno',
    price: '$120.00',
    image: IMAGES.scannerBootsCutout,
    alt: 'Botines Chelsea cuero marrón espresso',
  },
  {
    id: 'scan-scarf',
    key: 'scarf',
    name: 'Bufanda Cachemira Avena',
    brand: 'Acne Studios',
    fabric: 'Cachemira 100%',
    aiTag: 'IA detectó: Cachemira · Avena · Invierno',
    categoryLabel: 'Accesorios > Bufandas',
    category: 'Accesorios',
    colorLabel: 'Avena',
    color: 'Beige',
    swatchClass: 'bg-surface-dim',
    locationValue: 'cajon-2',
    locationName: 'Caja Temporada',
    season: 'Otoño/Invierno',
    price: '$38.00',
    image: IMAGES.scannerScarfCutout,
    alt: 'Bufanda de cachemira color avena',
  },
];

export const INITIAL_CANVAS_GARMENTS: CanvasGarment[] = [
  {
    id: 'canvas-top',
    slot: 'top',
    name: 'Cuello Alto Blanco',
    badge: 'Top · Blanco',
    colorTone: 'neutral',
    image: IMAGES.studioWhiteTurtleneck,
    alt: 'Cuello alto blanco',
  },
  {
    id: 'canvas-coat',
    slot: 'coat',
    name: 'Gabardina Beige',
    badge: 'Abrigo · Beige',
    colorTone: 'warm',
    image: IMAGES.studioBeigeTrench,
    alt: 'Gabardina beige',
  },
  {
    id: 'canvas-bottom',
    slot: 'bottom',
    name: 'Jeans Rectos Oscuros',
    badge: 'Inferior · Índigo',
    colorTone: 'cool',
    image: IMAGES.studioDarkDenim,
    alt: 'Jeans rectos oscuros',
  },
  {
    id: 'canvas-shoes',
    slot: 'shoes',
    name: 'Mocasines Piel Marrón',
    badge: 'Calzado · Piel',
    colorTone: 'warm',
    image: IMAGES.studioBrownLoafers,
    alt: 'Mocasines piel marrón',
  },
];

export const STUDIO_DRAWER_ITEMS: DrawerGarment[] = [
  {
    id: 'dr-poplin',
    name: 'Camisa Popelín',
    category: 'Tops',
    slot: 'top',
    badge: 'Top · Popelín',
    colorTone: 'neutral',
    image: IMAGES.drawerPoplinShirt,
    alt: 'Camisa Popelín blanca',
  },
  {
    id: 'dr-cashmere',
    name: 'Jersey Cashmere',
    category: 'Tops',
    slot: 'top',
    badge: 'Top · Avena',
    colorTone: 'warm',
    image: IMAGES.drawerCashmereSweater,
    alt: 'Jersey Cashmere avena',
  },
  {
    id: 'dr-silk-top',
    name: 'Top Seda Gris',
    category: 'Tops',
    slot: 'top',
    badge: 'Top · Gris',
    colorTone: 'neutral',
    image: IMAGES.drawerGreySilkTop,
    alt: 'Top Seda Gris',
  },
  {
    id: 'dr-striped-tee',
    name: 'Camiseta Rayas',
    category: 'Tops',
    slot: 'top',
    badge: 'Top · Rayas',
    colorTone: 'cool',
    image: IMAGES.drawerStripedTee,
    alt: 'Camiseta Rayas Breton',
  },
  {
    id: 'dr-beige-trousers',
    name: 'Pantalón Pinzas',
    category: 'Inferiores',
    slot: 'bottom',
    badge: 'Inferior · Beige',
    colorTone: 'warm',
    image: IMAGES.wardrobeBeigeTrousers,
    alt: 'Pantalón Pinzas Beige',
  },
  {
    id: 'dr-emerald-skirt',
    name: 'Falda Esmeralda',
    category: 'Inferiores',
    slot: 'bottom',
    badge: 'Inferior · Verde',
    colorTone: 'cool',
    image: IMAGES.analyticsEmeraldSkirt,
    alt: 'Falda Plisada Esmeralda',
  },
  {
    id: 'dr-denim-jacket',
    name: 'Chaqueta Denim',
    category: 'Abrigos',
    slot: 'coat',
    badge: 'Abrigo · Denim',
    colorTone: 'cool',
    image: IMAGES.wardrobeDenimJacket,
    alt: 'Chaqueta Denim Azul',
  },
  {
    id: 'dr-cream-blazer',
    name: 'Blazer Crema',
    category: 'Abrigos',
    slot: 'coat',
    badge: 'Abrigo · Crema',
    colorTone: 'warm',
    image: IMAGES.analyticsCreamBlazer,
    alt: 'Blazer Crema Lino',
  },
  {
    id: 'dr-white-sneakers',
    name: 'Zapatillas Piel',
    category: 'Calzado',
    slot: 'shoes',
    badge: 'Calzado · Blanco',
    colorTone: 'neutral',
    image: IMAGES.wardrobeWhiteSneakers,
    alt: 'Zapatillas Piel Blancas',
  },
  {
    id: 'dr-black-boots',
    name: 'Botines Negros',
    category: 'Calzado',
    slot: 'shoes',
    badge: 'Calzado · Negro',
    colorTone: 'neutral',
    image: IMAGES.analyticsBlackBoots,
    alt: 'Botines Negros Piel',
  },
  {
    id: 'dr-slip-dress',
    name: 'Vestido Lencero',
    category: 'Vestidos',
    slot: 'top',
    badge: 'Vestido · Seda',
    colorTone: 'neutral',
    image: IMAGES.tryOnSlipDress,
    alt: 'Vestido Lencero Negro',
  },
  {
    id: 'dr-evening-dress',
    name: 'Vestido Noche',
    category: 'Vestidos',
    slot: 'top',
    badge: 'Vestido · Gala',
    colorTone: 'neutral',
    image: IMAGES.homeOutfitEvening,
    alt: 'Vestido Noche Minimalista',
  },
  {
    id: 'dr-oatmeal-scarf',
    name: 'Bufanda Avena',
    category: 'Accesorios',
    slot: 'accessory',
    badge: 'Accesorio · Cashmere',
    colorTone: 'warm',
    image: IMAGES.scannerScarfCutout,
    alt: 'Bufanda de cachemira avena',
  },
  {
    id: 'dr-leather-belt-look',
    name: 'Look Accesorios Día',
    category: 'Accesorios',
    slot: 'accessory',
    badge: 'Accesorio · Cápsula',
    colorTone: 'warm',
    image: IMAGES.onboardingTrench,
    alt: 'Accesorios cápsula en tono camel',
  },
];

export const PARIS_DAILY_PLANS: DailyTravelPlan[] = [
  {
    id: 'day-1',
    dayBadge: 'Día 1: Llegada',
    title: 'Trench + Vaqueros',
    subtitle: '3 prendas · Cómodo',
    image: IMAGES.parisDay1,
    alt: 'Look Día 1 Llegada a París',
  },
  {
    id: 'day-2',
    dayBadge: 'Día 2: Museo y Cena',
    title: 'Blazer Azul + Botines',
    subtitle: '4 prendas · Elegante',
    image: IMAGES.parisDay2,
    alt: 'Look Día 2 Museo y Cena',
  },
  {
    id: 'day-3',
    dayBadge: 'Día 3: Le Marais',
    title: 'Abrigo Lana + Jersey',
    subtitle: '3 prendas · Abrigo',
    image: IMAGES.parisDay3,
    alt: 'Look Día 3 Le Marais',
  },
  {
    id: 'day-4',
    dayBadge: 'Día 4: Regreso',
    title: 'Cárdigan + Mocasines',
    subtitle: '3 prendas · Ligero',
    image: IMAGES.parisDay4,
    alt: 'Look Día 4 Regreso',
  },
];

export const INITIAL_PACKING_ITEMS: PackingChecklistItem[] = [
  { id: 'pk-1', name: 'Camiseta Blanca', zoneId: 'armario', packed: true },
  { id: 'pk-2', name: 'Vaqueros Negros', zoneId: 'armario', packed: true },
  { id: 'pk-3', name: 'Gabardina Beige', zoneId: 'armario', packed: true },
  { id: 'pk-4', name: 'Jersey Rayas Breton', zoneId: 'armario', packed: true },
  { id: 'pk-5', name: 'Zapatillas Piel Blancas', zoneId: 'armario', packed: true },
  { id: 'pk-6', name: 'Botines Chelsea Negros', zoneId: 'armario', packed: true },
  { id: 'pk-7', name: 'Abrigo de Lana', zoneId: 'trastero', packed: false },
  { id: 'pk-8', name: 'Bufanda de Cashmere', zoneId: 'trastero', packed: true },
];

export const INITIAL_HOME_ZONES: HomeZone[] = [
  {
    id: 'zone-main',
    name: 'Armario Principal',
    roomLabel: 'Dormitorio · Barra A y B',
    kind: 'armario',
    isDefault: true,
  },
  {
    id: 'zone-box',
    name: 'Caja Temporada',
    roomLabel: 'Trastero · Almacenaje',
    kind: 'almacenaje',
  },
  {
    id: 'zone-laundry',
    name: 'Lavandería',
    roomLabel: 'Cuarto de lavado',
    kind: 'cuidado',
  },
  {
    id: 'zone-dryclean',
    name: 'Tintorería',
    roomLabel: 'Cuidado externo',
    kind: 'cuidado',
  },
  {
    id: 'zone-lent',
    name: 'Prestado',
    roomLabel: 'Fuera de casa · Devolver',
    kind: 'cuidado',
  },
  {
    id: 'zone-dressing-room',
    name: 'Vestidor Invitados',
    roomLabel: 'Habitación virtual · Cápsula',
    kind: 'habitacion',
    isVirtual: true,
  },
];

export const INITIAL_VTON_PHOTOS: VtonPhoto[] = [
  {
    id: 'vton-1',
    label: 'Mi Foto Cuerpo Entero (Foto 1)',
    image: IMAGES.profileVton1,
    alt: 'Foto cuerpo entero 1 para probador IA',
  },
  {
    id: 'vton-2',
    label: 'Foto Estudio Luz Día (Foto 2)',
    image: IMAGES.profileVton2,
    alt: 'Foto estudio luz día 2 para probador IA',
  },
];

export const INITIAL_USER_PROFILE = {
  fullName: '',
  email: '',
  city: 'Madrid',
  stylePreference: 'Minimalista',
  sizePreference: 'M',
  authProvider: 'google' as const,
  registered: false,
  avatarUrl: '',
};

export const INITIAL_TRIPS: TripPlan[] = [
  {
    id: 'trip-paris',
    destination: 'París',
    startDate: '2026-10-12',
    endDate: '2026-10-15',
    weatherNote: '14°C · Lluvia',
    daysCount: 4,
    alertMessage:
      "¡Atención! Tu 'Blazer Azul' está en 'Tintorería'. Recógelo antes del 11 Oct.",
    dailyPlans: PARIS_DAILY_PLANS,
    items: [
      { id: 'pk-1', name: 'Camiseta Popelín Blanca', locationLabel: 'Armario Principal', garmentId: 'g-white-tee', packed: true, wornCount: 0 },
      { id: 'pk-2', name: 'Vaqueros Negros', locationLabel: 'Armario Principal', packed: true, wornCount: 0 },
      { id: 'pk-3', name: 'Gabardina Beige', locationLabel: 'Caja Temporada', garmentId: 'g-beige-trench', packed: true, wornCount: 0 },
      { id: 'pk-4', name: 'Jersey Rayas Breton', locationLabel: 'Armario Principal', packed: true, wornCount: 0 },
      { id: 'pk-5', name: 'Zapatillas Piel Blancas', locationLabel: 'Armario Principal', garmentId: 'g-white-sneakers', packed: true, wornCount: 0 },
      { id: 'pk-6', name: 'Botines Chelsea Negros', locationLabel: 'Armario Principal', packed: true, wornCount: 0 },
      { id: 'pk-7', name: 'Abrigo de Lana', locationLabel: 'Caja Temporada', packed: false, wornCount: 0 },
      { id: 'pk-8', name: 'Bufanda de Cashmere', locationLabel: 'Caja Temporada', packed: true, wornCount: 0 },
    ],
    usageReviewStatus: 'pending',
  },
];

function formatSeedDateOffset(offsetDays: number): string {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export const INITIAL_CALENDAR_OUTFITS: CalendarOutfitEntry[] = [
  {
    id: 'cal-seed-today',
    date: formatSeedDateOffset(0),
    title: 'Sastrería Minimalista',
    occasion: 'Trabajo',
    notes: 'Reunión editorial de mañana',
    image: IMAGES.homeOutfitWork,
    garmentNames: ['Camisa Seda Negra', 'Pantalón Pinzas Beige', 'Blazer Azul Marino'],
    garmentIds: ['g-black-silk-shirt', 'g-beige-trousers', 'g-blue-blazer'],
    usageStatus: 'pending',
    source: 'home',
  },
  {
    id: 'cal-seed-yesterday',
    date: formatSeedDateOffset(-1),
    title: 'Oficina Neutros',
    occasion: 'Trabajo',
    notes: 'Look planificado para ayer',
    image: IMAGES.homeOutfitCasual,
    garmentNames: ['Camisa Seda Negra', 'Pantalón Pinzas Beige'],
    garmentIds: ['g-black-silk-shirt', 'g-beige-trousers'],
    usageStatus: 'pending',
    source: 'studio',
  },
  {
    id: 'cal-seed-past-confirmed',
    date: formatSeedDateOffset(-5),
    title: 'Denim Urbano Confirmado',
    occasion: 'Casual',
    notes: 'Confirmado tras su uso',
    image: IMAGES.homeOutfitCasual,
    garmentNames: ['Chaqueta Denim Azul', 'Zapatillas Piel Blancas', 'Camiseta Popelín Blanca'],
    garmentIds: ['g-denim-jacket', 'g-white-sneakers', 'g-white-tee'],
    usageStatus: 'confirmed',
    source: 'studio',
  },
  {
    id: 'cal-seed-weekend',
    date: formatSeedDateOffset(2),
    title: 'Capas Ligeras de Paseo',
    occasion: 'Casual',
    notes: 'Fin de semana al aire libre',
    image: IMAGES.homeOutfitCasual,
    garmentNames: ['Chaqueta Denim Azul', 'Zapatillas Piel Blancas'],
    garmentIds: ['g-denim-jacket', 'g-white-sneakers'],
    usageStatus: 'pending',
    source: 'studio',
  },
];

