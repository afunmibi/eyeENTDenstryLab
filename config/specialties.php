<?php

return [
    'items' => [
        'eye' => [
            'label' => 'Eye / Optometry Clinic',
            'home_path' => '/eye-clinic',
            'department' => ['name' => 'Eye Clinic', 'slug' => 'eye-clinic'],
            'modules' => ['eye', 'clinical_core', 'prescriptions'],
        ],
        'ent' => [
            'label' => 'ENT Clinic',
            'home_path' => '/ent-clinic',
            'department' => ['name' => 'ENT Clinic', 'slug' => 'ent-clinic'],
            'modules' => ['ent', 'clinical_core', 'prescriptions'],
        ],
        'dental' => [
            'label' => 'Dental Clinic',
            'home_path' => '/dental-clinic',
            'department' => ['name' => 'Dental Clinic', 'slug' => 'dental-clinic'],
            'modules' => ['dental', 'clinical_core', 'prescriptions'],
        ],
        'laboratory' => [
            'label' => 'Medical Laboratory',
            'home_path' => '/laboratory',
            'department' => ['name' => 'Laboratory', 'slug' => 'laboratory'],
            'modules' => ['laboratory'],
        ],
        'pharmacy' => [
            'label' => 'Pharmacy',
            'home_path' => '/pharmacy',
            'department' => ['name' => 'Pharmacy', 'slug' => 'pharmacy'],
            'modules' => ['pharmacy', 'prescriptions'],
        ],
        'radiology' => [
            'label' => 'Radiology & Imaging',
            'home_path' => '/radiology',
            'department' => ['name' => 'Radiology', 'slug' => 'radiology'],
            'modules' => ['radiology'],
        ],
        'cardiology' => [
            'label' => 'Cardiology Clinic',
            'home_path' => '/cardiology',
            'department' => ['name' => 'Cardiology', 'slug' => 'cardiology'],
            'modules' => ['cardiology', 'clinical_core', 'prescriptions'],
        ],
        'physiotherapy' => [
            'label' => 'Physiotherapy Clinic',
            'home_path' => '/physiotherapy',
            'department' => ['name' => 'Physiotherapy', 'slug' => 'physiotherapy'],
            'modules' => ['physiotherapy', 'clinical_core', 'prescriptions'],
        ],
        'psychiatry' => [
            'label' => 'Psychiatry Clinic',
            'home_path' => '/psychiatry',
            'department' => ['name' => 'Psychiatry', 'slug' => 'psychiatry'],
            'modules' => ['psychiatry', 'clinical_core', 'prescriptions'],
        ],
        'radiotherapy' => [
            'label' => 'Radiotherapy & Oncology',
            'home_path' => '/radiotherapy',
            'department' => ['name' => 'Radiotherapy', 'slug' => 'radiotherapy'],
            'modules' => ['radiotherapy', 'clinical_core', 'prescriptions'],
        ],
        'all' => [
            'label' => 'Full Hospital / Multi-Specialty (Admin)',
            'home_path' => '/dashboard',
            'department' => null,
            'modules' => ['*'],
        ],
    ],

    // Maps Role::slug to specialty inside a Multi-Specialty ('all') hospital
    'role_map' => [
        'admin' => 'all',
        'pharmacist' => 'pharmacy',
        'dentist' => 'dental',
        'optometrist' => 'eye',
        'ent-specialist' => 'ent',
        'lab-technician' => 'laboratory',
        'radiologist' => 'radiology',
        'physiotherapist' => 'physiotherapy',
        'psychiatrist' => 'psychiatry',
        'cardiologist' => 'cardiology',
        'oncologist' => 'radiotherapy',
    ],

    // Operational staff roles available to EVERY clinic (intersected with clinic's subscribed specialties)
    'staff_roles' => [
        'doctor' => [
            'home_path' => null, // uses clinic's primary specialty home_path
            'allowed_modules' => ['general_dashboard', 'clinical_core', 'prescriptions', 'eye', 'ent', 'dental', 'cardiology', 'physiotherapy', 'psychiatry', 'radiotherapy', 'laboratory', 'radiology', 'pharmacy', 'reports'],
            'denied_modules' => ['users', 'settings', 'subscription'],
        ],
        'nurse' => [
            'home_path' => '/queues',
            'allowed_modules' => ['clinical_core', 'prescriptions'],
            'denied_modules' => ['general_dashboard', 'users', 'settings', 'subscription', 'billing', 'service_prices', 'reports', 'audit', 'pharmacy', 'laboratory', 'radiology', 'eye', 'ent', 'dental', 'cardiology', 'physiotherapy', 'psychiatry', 'radiotherapy'],
        ],
        'accountant' => [
            'home_path' => '/billing',
            'allowed_modules' => ['billing', 'service_prices', 'reports', 'audit'],
            'denied_modules' => ['general_dashboard', 'users', 'settings', 'subscription', 'clinical_core', 'prescriptions', 'pharmacy', 'laboratory', 'radiology', 'eye', 'ent', 'dental', 'cardiology', 'physiotherapy', 'psychiatry', 'radiotherapy'],
        ],
        'receptionist' => [
            'home_path' => '/patients',
            'allowed_modules' => ['clinical_core', 'billing'],
            'denied_modules' => ['general_dashboard', 'users', 'settings', 'subscription', 'service_prices', 'reports', 'audit', 'prescriptions', 'pharmacy', 'laboratory', 'radiology', 'eye', 'ent', 'dental', 'cardiology', 'physiotherapy', 'psychiatry', 'radiotherapy'],
        ],
        'desk-officer' => [
            'home_path' => '/patients',
            'allowed_modules' => ['clinical_core', 'billing'],
            'denied_modules' => ['general_dashboard', 'users', 'settings', 'subscription', 'service_prices', 'reports', 'audit', 'prescriptions', 'pharmacy', 'laboratory', 'radiology', 'eye', 'ent', 'dental', 'cardiology', 'physiotherapy', 'psychiatry', 'radiotherapy'],
        ],
        'cashier' => [
            'home_path' => '/billing',
            'allowed_modules' => ['billing', 'pharmacy'],
            'denied_modules' => ['general_dashboard', 'users', 'settings', 'subscription', 'service_prices', 'reports', 'audit', 'clinical_core', 'prescriptions', 'laboratory', 'radiology', 'eye', 'ent', 'dental', 'cardiology', 'physiotherapy', 'psychiatry', 'radiotherapy'],
        ],
    ],
];
