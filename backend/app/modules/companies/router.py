from fastapi import APIRouter, Depends, Query, Request, status, File, UploadFile

from app.common.access import DataScope, get_data_scope
from app.common.exceptions import CompanyNotFoundError, PermissionDeniedError

from app.modules.companies.dependencies import get_company_service
from app.modules.companies.schema import (
    CompanyCreate,
    CompanyUpdate,
    CompanyResponse,
    CompanyListResponse,
)
from app.modules.companies.service import CompanyService
from app.modules.permissions.dependencies import require_permission
from app.modules.companies.api_key_dependencies import (
    get_company_api_key_service,
)
from app.modules.companies.api_key_service import CompanyApiKeyService
from app.modules.companies.api_key_schema import (
    CompanyApiKeyCreate,
    CompanyApiKeyResponse,
    CompanyApiKeyCreatedResponse,
)

async def company_in_scope(
    request: Request,
    scope: DataScope = Depends(get_data_scope),
) -> None:
    """Keep users inside the companies they may reach.

    Applied to every route below.  Reading a company's basic record is
    open for the user's own company and the companies their role works
    on; everything else (editing, logo, API keys) is for the user's own
    company only.  Other companies are answered as if they did not exist.
    """
    company_id = request.path_params.get("company_id")

    if company_id is None:
        return

    if not str(company_id).isdigit():
        raise CompanyNotFoundError()

    company_id = int(company_id)

    is_plain_read = (
        request.method == "GET"
        and request.url.path.rstrip("/").endswith(f"/companies/{company_id}")
    )

    visible = scope.visible_company_ids()

    if is_plain_read and (visible is None or company_id in visible):
        return

    if not scope.allows_company(company_id):
        raise CompanyNotFoundError()


async def all_companies_only(
    scope: DataScope = Depends(get_data_scope),
) -> None:
    """Creating and deleting companies is for users who manage them all."""
    if not scope.all_companies:
        raise PermissionDeniedError()


router = APIRouter(
    prefix="/companies",
    tags=["Companies"],
    dependencies=[Depends(company_in_scope)],
)

@router.post(
    "/",
    response_model=CompanyResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[
        Depends(require_permission("companies.create")),
        Depends(all_companies_only),
    ]
)
async def create_company(
    data: CompanyCreate,
    service: CompanyService = Depends(get_company_service)
):
    return await service.create_company(data)

@router.get(
    "/",
    response_model=CompanyListResponse,
    dependencies=[
        Depends(require_permission("companies.view"))
    ]
)

async def list_companies(
    search: str | None = Query(
        default=None,
        min_length=1,
    ),
    page: int = Query(
        default=1,
        ge=1,
    ),
    page_size: int = Query(
        default=20,
        ge=1,
        le=100,
    ),
    service: CompanyService = Depends(get_company_service),
    scope: DataScope = Depends(get_data_scope),
):
    return await service.get_companies(
        search=search,
        page=page,
        page_size=page_size,
        company_ids=scope.visible_company_ids(),
    )

@router.get(
    "/{company_id}",
    response_model=CompanyResponse,
    dependencies=[
        Depends(require_permission("companies.view"))
    ],
)
async def get_company(
    company_id: int,
    service: CompanyService = Depends(get_company_service),
):
    return await service.get_company(company_id)


@router.patch(
    "/{company_id}",
    response_model=CompanyResponse,
    dependencies=[
        Depends(require_permission("companies.update"))
    ],
)
async def update_company(
    company_id: int,
    data: CompanyUpdate,
    service: CompanyService = Depends(get_company_service),
):
    return await service.update_company(
        company_id=company_id,
        data=data,
    )


@router.delete(
    "/{company_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[
        Depends(require_permission("companies.delete")),
        Depends(all_companies_only),
    ],
)
async def delete_company(
    company_id: int,
    service: CompanyService = Depends(get_company_service),
):
    await service.delete_company(company_id)

@router.post(
    "/{company_id}/logo",
    response_model=CompanyResponse,
    dependencies=[
        Depends(require_permission("companies.update"))
    ],
)
async def upload_company_logo(
    company_id: int,
    logo: UploadFile = File(...),
    service: CompanyService = Depends(get_company_service),
):
    return await service.upload_logo(
        company_id=company_id,
        logo=logo,
    )

@router.delete(
    "/{company_id}/logo",
    response_model=CompanyResponse,
    dependencies=[
        Depends(require_permission("companies.update"))
    ],
)
async def remove_company_logo(
    company_id: int,
    service: CompanyService = Depends(get_company_service),
):
    return await service.remove_logo(company_id)

@router.post(
    "/{company_id}/api-keys",
    response_model=CompanyApiKeyCreatedResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[
        Depends(require_permission("companies.update"))
    ],
)
async def create_company_api_key(
    company_id: int,
    data: CompanyApiKeyCreate,
    service: CompanyApiKeyService = Depends(
        get_company_api_key_service
    ),
):
    api_key, plain_api_key = await service.create_api_key(
        company_id=company_id,
        data=data,
    )

    return CompanyApiKeyCreatedResponse(
        id=api_key.id,
        company_id=api_key.company_id,
        name=api_key.name,
        key_prefix=api_key.key_prefix,
        is_active=api_key.is_active,
        created_at=api_key.created_at,
        updated_at=api_key.updated_at,
        api_key=plain_api_key,
    )

@router.get(
    "/{company_id}/api-keys",
    response_model=list[CompanyApiKeyResponse],
    dependencies=[
        Depends(require_permission("companies.view"))
    ],
)
async def get_company_api_keys(
    company_id: int,
    service: CompanyApiKeyService = Depends(
        get_company_api_key_service
    ),
):
    return await service.get_company_api_keys(company_id)

@router.delete(
    "/{company_id}/api-keys/{key_id}",
    response_model=CompanyApiKeyResponse,
    dependencies=[
        Depends(require_permission("companies.update"))
    ],
)
async def revoke_company_api_key(
    company_id: int,
    key_id: int,
    service: CompanyApiKeyService = Depends(
        get_company_api_key_service
    ),
):
    return await service.revoke_api_key(
        company_id=company_id,
        key_id=key_id,
    )
