---
title: How to build and run custom ios Apps
subtitle: 'Developer Diaries #01'
description: |-
  I have small app ideas but don't have an Apple Developer ID or even have intention to buy one.
  Here is my diary on how I manage this.
createdAt: 2026-12-29
tags:
  - ios
  - developer
  - selh-host
series: Developer Diaries
coverImage: https://images.vps.giraycoskun.dev/blog-banners/sidestore-publish-flow.png
author:
  name: Giray Coskun
  avatar: https://avatars.githubusercontent.com/u/37620872?s=400&u=3b9d821e80e76abc209441bc88b128956e77cbd2&v=4
draft: true
---

# Hosting ios Apps

I know guides/tutorials are now created by AI this is just a reflection of my personal experience not a full guide go to your favorite agent for that.

Building apps became so much simpler wiht the rise of almighty AI coders but uploading to Apple Store did not. I don't want to jump hoops just for a simple  custom tracker app; I have enough free tokens so like every other developer I have also my custom apps. To be honest; I think Hubblarr is better than most but still very niche for me to actually go thorugh the App store procedures or even buy developer ID. And I am still not courageous enough to jailbreak my iphone. So here we go.

Based on my projects:
- [Tally](https://tally.vps.giraycoskun.dev/)
- [Hubblarr](https://hubblarr.vps.giraycoskun.dev/)

## Limitations

Before going forward i want to disclose the limitaitons of the end result. Nothing is only butterfloes and rainbows at the end of this. Without jailbreaking the phone there are still severe restrictions on running self-signed apps. 
Biggest lmitations are number of apps are limited to 10 and each app lasts only 7 days then needs re-signing to fucntion and no auto-updates.
My set up to handle these limitations is currently removes number of app limitations via LiveContainer, use Github json and ipa compilation releases as sources to update and refresh via sidestore every 7 days through iphone automations. 
So most of the problems are solved but still it is a very custom and still not as robust as one might hope. 

## Step 1: Build the App

Well, coding agent can do this fairly so make it build one.

## Step 2: Compile the APP into .ipa files

You need .ipa files these are compiled app binaries that runs on iphones but it is not straightforward to actually download it into iphone because they need to be signed with a developer ID normally. But thanks to some EU regualtion or maybe anti-trust laws I am not really sure we can do something called **sideload** 10 apps onto our iphone with signing only our basic Apple ID. 

## Step 3: Sideload the App 

I ahve came accross 3 alternatices
- Manually via iLoader
- Altstore (+Altserver)
- Sidestore (+ LiveContainer)

iLoader is the most straightforward but the most manual option and updates/refreshes require you to manually handle them every time.

Both Altstore and Sidestore works simialry as Sidestore is a fork of Altstore which doesn't require an Altserver to refresh.

All 3 options require an initial computer connection and then some.

But once you set-up the github workflows and refresh automations the third option should handle updates, refreshing apps (every 7 days) and even be able to downlaod more than 10 apps per device.
