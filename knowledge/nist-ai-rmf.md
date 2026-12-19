---
title: NIST AI Risk Management Framework (AI RMF 1.0)
source_url: https://www.nist.gov/itl/ai-risk-management-framework
license_note: Summary written for EthiCheck in its own words. Not official NIST text.
version: AI RMF 1.0, January 2023
retrieved_on: 2026-12-15
---

## What the framework is

The AI RMF is voluntary guidance from the US National Institute of Standards and Technology. It helps an organisation find, judge and reduce the risks of an AI system across its whole life. It has two main parts: a description of what makes AI trustworthy, and a core made of four functions called Govern, Map, Measure and Manage. Govern runs through the other three. The framework gives no certificate and sets no fixed pass mark. Each organisation decides how much risk it will accept and matches its effort to that.

Source: https://www.nist.gov/itl/ai-risk-management-framework

## Govern: policies, roles and culture

Govern is about whether the organisation is set up to handle AI risk at all. It looks for written policies that reflect legal duties and trustworthy AI, and for a stated level of acceptable risk. Roles and reporting lines should be documented, staff trained, and senior leaders answerable for risk decisions. Decisions should draw on people with different backgrounds and skills, and it should be clear who oversees the system and how. Teams should be free to question a design, record its possible harms and share news of incidents. Feedback from people outside the team should reach the designers. Govern also covers suppliers: data, software and models bought from others need their own checks and a fallback if they fail. Plans should exist for retiring a system safely.

A case shows a Govern gap when nobody is named as responsible, when there is no policy behind the deployment, or when a vendor's model is used without any review.

Source: https://airc.nist.gov/airmf-resources/airmf/5-sec-core/

## Map: context, purpose and likely impact

Map is about understanding the system before judging it. The organisation should record the intended purpose, the expected users, the setting, the laws that apply and the known limits. It should say what task the AI performs and by what method, where its knowledge runs out, and how people will oversee its output. Benefits and costs should both be examined, including costs that are not financial. Components from third parties should be listed with their legal and intellectual property risks. Finally, the organisation should estimate how likely and how large the effects could be, good and bad, on individuals, groups, organisations and society, and should consult the people affected.

A case shows a Map gap when the purpose is vague, when affected groups are missing from the description, or when only the benefits are discussed.

Source: https://airc.nist.gov/airmf-resources/airmf/5-sec-core/

## Measure: testing and tracking risk

Measure turns concerns into evidence. Teams should choose suitable metrics, starting with the most serious risks, and write down any risk they cannot measure. Test data, tools and methods should be documented. The system should be checked for validity, reliability, safety, security, transparency, privacy, fairness, bias, explainability and environmental effect. People who did not build the system should take part in the assessment. Testing does not end at launch: known, unexpected and newly emerging risks should be tracked over time, and users and affected communities need a way to report problems and to appeal results. Measurements should be tied to the real setting and checked with experts in that field.

A case shows a Measure gap when it reports one overall accuracy figure, gives no results for separate groups, or has no monitoring after launch.

Source: https://airc.nist.gov/airmf-resources/airmf/5-sec-core/

## Manage: acting on the risks found

Manage is about decisions and follow-through. Risks should be ranked by impact, likelihood and the resources available. For each serious risk the organisation chooses to reduce it, transfer it, avoid it or accept it, and records what risk remains. There should be a clear decision on whether to go ahead. Options that do not use AI should be considered. After launch there should be monitoring, a route for users to appeal or override a result, an incident response plan, a recovery plan and controlled change. The organisation must be able to switch off a system that behaves in ways it was not meant to. Suppliers and pre-trained models need continuing checks. When something goes wrong, affected people should be told.

A case shows a Manage gap when risks are listed without owners, when there is no way to stop the system, or when people cannot contest an outcome.

Source: https://airc.nist.gov/airmf-resources/airmf/5-sec-core/

## Characteristics of trustworthy AI

The framework describes seven characteristics. A system should be valid and reliable, meaning it is shown to do its job and keeps doing it. It should be safe for life, health, property and the environment. It should be secure and resilient, resisting attacks such as poisoned data and failing gently. It should be accountable and transparent, so people who deal with it can learn about it. It should be explainable and interpretable: how it works, and what an output means in context. It should protect privacy, including against facts inferred by the AI. It should be fair, with harmful bias managed.

These can pull against each other. A more accurate model may be harder to explain. Protecting privacy can cost accuracy when data is scarce, and that can affect fairness. A system that is strong on one characteristic and weak on another is still a problem, so the balance must be chosen for the context and explained.

Source: https://airc.nist.gov/airmf-resources/airmf/3-sec-characteristics/

## Three kinds of bias

The framework separates three sources of bias. Systemic bias comes from data sets, from the habits and rules of organisations, and from wider society. Computational and statistical bias comes from data and algorithms, often because the sample does not represent the people the system is used on. Human-cognitive bias comes from how people read an AI output, fill gaps in information or understand what the system is for. All three can appear without any prejudice or intent to discriminate. Removing one kind does not remove the others, and reducing bias does not by itself make a system fair. What counts as fair also varies between cultures and uses.

For hiring, lending, health and policing cases, all three kinds should be examined: past decisions in the training data, groups that are under-represented, and staff who trust the score too much.

Source: https://airc.nist.gov/airmf-resources/airmf/3-sec-characteristics/
