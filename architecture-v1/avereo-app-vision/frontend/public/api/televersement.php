<?php
declare(strict_types=1);
require __DIR__ . '/bootstrap.php';
require_once __DIR__ . '/lib/televersement.php';
$config = vision_bootstrap();
$method = vision_require_method(['OPTIONS','POST','HEAD','PATCH','DELETE']);
header('Tus-Resumable: 1.0.0');
header('Tus-Version: 1.0.0');
header('Tus-Extension: creation,termination,expiration');
header('Tus-Max-Size: 1073741824');
header('Cache-Control: no-store');
if ($method === 'OPTIONS') { http_response_code(204); exit; }
if (($_SERVER['HTTP_TUS_RESUMABLE'] ?? '') !== '1.0.0') vision_error(412,'tus_version','Version tus attendue : 1.0.0.');
$identity = vision_require_identity($config);
$role = vision_role_for_identity($identity,$config);
$pdo = vision_pdo($config);
$projectId = $_GET['project'] ?? null; $id = $_GET['upload'] ?? null;
if (!vision_project_id_is_valid($projectId) || ($method !== 'POST' && !vision_media_uuid($id))) vision_error(404,'not_found','Envoi introuvable.');
$project = vision_project_find($pdo,$projectId);
if (!$project || !vision_can_on_project($role,'read',$identity,$project)) vision_error(404,'not_found','Envoi introuvable.');
if (!vision_can_on_project($role,'update',$identity,$project)) vision_error(403,'forbidden','Action non autorisée.');
$input = $method === 'PATCH' ? fopen('php://input','rb') : null;
$result = vision_upload_operation($pdo,$project,$identity,$method,$id,(string)$config['media_directory'],[
 'metadata'=>(string)($_SERVER['HTTP_UPLOAD_METADATA'] ?? ''), 'length'=>(string)($_SERVER['HTTP_UPLOAD_LENGTH'] ?? ''),
 'offset'=>(string)($_SERVER['HTTP_UPLOAD_OFFSET'] ?? ''), 'type'=>(string)($_SERVER['CONTENT_TYPE'] ?? '')],$input);
if (isset($result['id'])) header('Location: televersement.php?project='.$project['public_id'].'&upload='.$result['id']);
header('Upload-Offset: '.$result['offset']); header('Upload-Length: '.$result['length']);
if (isset($result['expires'])) header('Upload-Expires: '.gmdate('D, d M Y H:i:s',strtotime($result['expires'].' UTC')).' GMT');
http_response_code($result['status']);
